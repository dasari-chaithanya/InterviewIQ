import { Request, Response, NextFunction } from 'express';
import { voiceTurnService } from './voice-turn.service';
import { voiceTurnBodySchema } from './voice-turn.validation';
import { AppError } from '../../common/errors/AppError';

export class VoiceTurnController {
  processTurn = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;
      const file = (req as any).file as { buffer: Buffer; mimetype: string } | undefined;
      if (!file || !file.buffer || file.buffer.length === 0) {
        throw new AppError('Audio file is required (field "audio")', 400);
      }
      const body = voiceTurnBodySchema.parse(req.body ?? {});

      const result = await voiceTurnService.processTurn(userId, sessionId, {
        audio: file.buffer,
        mimeType: file.mimetype,
        turnId: body.turnId,
        language: body.language,
      });

      res.status(result.replay ? 200 : 201).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };
}

export const voiceTurnController = new VoiceTurnController();
