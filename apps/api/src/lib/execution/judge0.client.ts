import axios, { AxiosInstance } from 'axios';
import { logger } from '../../common/logger';
import { AppError } from '../../common/errors/AppError';

export class ExecutionCompilationError extends AppError {
  constructor(message: string = 'Compilation Error') { super(message, 400); }
}

export class ExecutionTimeoutError extends AppError {
  constructor(message: string = 'Execution Timeout') { super(message, 408); }
}

export class Judge0Client {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: process.env.JUDGE0_API_URL || 'https://judge0-ce.p.rapidapi.com',
      timeout: parseInt(process.env.JUDGE0_TIMEOUT_MS || '10000', 10),
      headers: {
        'Content-Type': 'application/json',
        'X-RapidAPI-Key': process.env.JUDGE0_API_KEY || '',
        'X-RapidAPI-Host': (process.env.JUDGE0_API_URL || '').replace('https://', '')
      }
    });
  }

  async createSubmission(payload: {
    language_id: number;
    source_code: string;
    stdin?: string;
    expected_output?: string;
  }): Promise<string> {
    try {
      const response = await this.api.post('/submissions', {
        ...payload,
        wait: false
      });
      return response.data.token;
    } catch (error: any) {
      logger.error('Judge0 Create Submission Error', { error: error.message });
      throw new AppError('Failed to communicate with execution engine', 502);
    }
  }

  async getSubmission(token: string): Promise<any> {
    try {
      const response = await this.api.get(`/submissions/${token}?base64_encoded=false`);
      return response.data;
    } catch (error: any) {
      logger.error('Judge0 Get Submission Error', { token, error: error.message });
      throw new AppError('Failed to fetch execution result', 502);
    }
  }
}

export const judge0Client = new Judge0Client();
