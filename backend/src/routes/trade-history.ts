import express, { Request, Response, RequestHandler } from 'express';
import multer from 'multer';
import path from 'path';
import { randomUUID } from 'crypto';
import { prisma } from '../database';
import { AuthRequest, requireAnyPermission, requirePermission, verifyToken } from '../middleware/auth';
import { Permission } from '../types/roles';
import { parseTradeHistoryWorkbook, ParsedTradeHistoryRecord } from '../services/tradeHistoryExcel';

const router = express.Router();
const maxUploadBytes = 5_000_000;

const workbookUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxUploadBytes, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (path.extname(file.originalname).toLowerCase() !== '.xlsx') {
      return callback(new Error('Upload an Excel workbook with the .xlsx extension.'));
    }
    callback(null, true);
  },
});

const receiveWorkbook: RequestHandler = (req, res, next) => {
  workbookUpload.single('file')(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ success: false, message: error.message });
    }
    if (error) {
      return res.status(400).json({
        success: false,
        message: error instanceof Error ? error.message : 'Failed to receive workbook.',
      });
    }
    next();
  });
};

router.get('/', async (req: Request, res: Response) => {
  try {
    const requestedLimit = Number(req.query.limit);
    const requestedOffset = Number(req.query.offset);
    const limit = Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 100) : 25;
    const offset = Number.isInteger(requestedOffset) ? Math.min(Math.max(requestedOffset, 0), 100_000) : 0;
    const [records, total] = await Promise.all([
      prisma.tradeHistoryRecord.findMany({
        where: { file: { isPublished: true } },
        orderBy: [{ clientDateTime: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: offset,
        select: {
          id: true,
          clientDateTime: true,
          pair: true,
          move: true,
          entryPoint: true,
          condition: true,
          exitPoint: true,
          pnl: true,
          exitTime: true,
        },
      }),
      prisma.tradeHistoryRecord.count({ where: { file: { isPublished: true } } }),
    ]);
    return res.json({ success: true, data: records, total, limit, offset });
  } catch (error) {
    console.error('Failed to fetch trade history', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch trade history.' });
  }
});

router.get('/files', verifyToken, requireAnyPermission([
  Permission.VIEW_TRADE_HISTORY,
  Permission.MANAGE_TRADE_HISTORY,
]), async (_req: AuthRequest, res: Response) => {
  try {
    const files = await prisma.tradeHistoryFile.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        originalName: true,
        isPublished: true,
        createdAt: true,
        _count: { select: { records: true } },
      },
    });
    return res.json({ success: true, data: files });
  } catch (error) {
    console.error('Failed to fetch trade history files', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch trade history files.' });
  }
});

router.patch('/files/:id', verifyToken, requirePermission(Permission.MANAGE_TRADE_HISTORY), async (req: AuthRequest, res: Response) => {
  if (typeof req.body?.isPublished !== 'boolean') {
    return res.status(400).json({ success: false, message: 'isPublished must be a boolean.' });
  }

  try {
    const result = await prisma.tradeHistoryFile.updateMany({
      where: { id: req.params.id },
      data: { isPublished: req.body.isPublished },
    });
    if (!result.count) {
      return res.status(404).json({ success: false, message: 'Trade history file not found.' });
    }
    return res.json({ success: true, data: { id: req.params.id, isPublished: req.body.isPublished } });
  } catch (error) {
    console.error('Failed to update trade history file visibility', error);
    return res.status(500).json({ success: false, message: 'Failed to update trade history file visibility.' });
  }
});

router.delete('/files/:id', verifyToken, requirePermission(Permission.MANAGE_TRADE_HISTORY), async (req: AuthRequest, res: Response) => {
  try {
    const result = await prisma.tradeHistoryFile.deleteMany({ where: { id: req.params.id } });
    if (!result.count) {
      return res.status(404).json({ success: false, message: 'Trade history file not found.' });
    }
    return res.json({ success: true, message: 'Trade history file deleted.' });
  } catch (error) {
    console.error('Failed to delete trade history file', error);
    return res.status(500).json({ success: false, message: 'Failed to delete trade history file.' });
  }
});

router.post('/upload', verifyToken, requirePermission(Permission.MANAGE_TRADE_HISTORY), receiveWorkbook, async (req: AuthRequest, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Select an .xlsx workbook to upload.' });
  }

  let records: ParsedTradeHistoryRecord[];
  try {
    records = await parseTradeHistoryWorkbook(req.file.buffer);
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error instanceof Error ? error.message : 'The uploaded workbook could not be read.',
    });
  }

  try {
    const result = await prisma.$transaction(async (transaction) => {
      const file = await transaction.tradeHistoryFile.create({
        data: {
          id: randomUUID(),
          originalName: req.file!.originalname,
          uploadedById: req.user!.userId,
        },
      });
      const inserted = await transaction.tradeHistoryRecord.createMany({
        data: records.map((record) => ({
          ...record,
          id: randomUUID(),
          uploadedById: req.user!.userId,
          fileId: file.id,
        })),
        skipDuplicates: true,
      });
      if (!inserted.count) {
        await transaction.tradeHistoryFile.delete({ where: { id: file.id } });
      }
      return inserted;
    });
    return res.status(201).json({
      success: true,
      message: 'Trade history uploaded successfully.',
      data: { imported: result.count, duplicatesSkipped: records.length - result.count },
    });
  } catch (error) {
    console.error('Failed to store uploaded trade history', error);
    return res.status(500).json({ success: false, message: 'Failed to store uploaded trade history.' });
  }
});

export default router;
