import { Request, Response, NextFunction } from 'express';
import { taxonomyService } from './taxonomy.service';
import {
  listRolesQuerySchema,
  skillsByRoleQuerySchema,
  topicsBySkillQuerySchema,
} from './taxonomy.validation';

export class TaxonomyController {
  getRoles = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = listRolesQuerySchema.parse(req.query);
      const roles = await taxonomyService.listActiveRoles(query.search);
      res.status(200).json({ status: 'success', data: { roles } });
    } catch (error) {
      next(error);
    }
  };

  getSkills = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = skillsByRoleQuerySchema.parse(req.query);
      const skills = await taxonomyService.listActiveSkillsForRole(query.role);
      res.status(200).json({ status: 'success', data: { skills } });
    } catch (error) {
      next(error);
    }
  };

  getTopics = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = topicsBySkillQuerySchema.parse(req.query);
      const topics = await taxonomyService.listActiveTopicsForSkill(query.skill);
      res.status(200).json({ status: 'success', data: { topics } });
    } catch (error) {
      next(error);
    }
  };
}

export const taxonomyController = new TaxonomyController();
