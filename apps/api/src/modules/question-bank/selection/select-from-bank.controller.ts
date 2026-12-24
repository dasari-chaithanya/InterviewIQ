import { Request, Response, NextFunction } from 'express';
import { selectFromBankService } from './select-from-bank.service';
import { selectFromBankSchema } from './selection.validation';

export class SelectFromBankController {
  selectFromBank = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;
      const input = selectFromBankSchema.parse(req.body ?? {});

      const result = await selectFromBankService.select(userId, sessionId, input);

      res.status(result.reused ? 200 : 201).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };
}

export const selectFromBankController = new SelectFromBankController();
