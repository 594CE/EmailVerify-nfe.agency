import { Request, Response } from 'express';
import { verifySingleEmail } from '../verification.controller';
import { VerificationService } from '@nfe/core';
import { logger } from '@nfe/config';
import { VerificationLog } from '@nfe/database';

// Mock Dependencies
jest.mock('@nfe/core');
jest.mock('@nfe/config', () => ({
  logger: { error: jest.fn() },
  verificationQueue: {},
  bulkVerificationQueue: {}
}));
jest.mock('@nfe/database', () => {
  return {
    VerificationLog: jest.fn().mockImplementation(() => ({
      save: jest.fn().mockResolvedValue(true)
    })),
    BulkJob: {}
  };
});

describe('Verification Controller - verifySingleEmail', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;

  beforeEach(() => {
    mockReq = {
      body: { email: 'test@example.com' },
      user: { userId: '123' }
    } as any;

    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    } as any;

    jest.clearAllMocks();
  });

  it('should successfully verify a single email and return 200', async () => {
    const mockResult = { status: 'valid', score: 0.99 };
    (VerificationService.verifyEmail as jest.Mock).mockResolvedValue(mockResult);

    await verifySingleEmail(mockReq as Request, mockRes as Response);

    expect(VerificationService.verifyEmail).toHaveBeenCalledWith('test@example.com');
    expect(VerificationLog).toHaveBeenCalledWith({
      userId: '123',
      email: 'test@example.com',
      status: 'valid',
      score: 0.99,
      provider: 'internal'
    });
    expect(mockRes.json).toHaveBeenCalledWith({ email: 'test@example.com', ...mockResult });
  });

  it('should return 500 when VerificationService.verifyEmail throws an error', async () => {
    const error = new Error('Verification failed');
    (VerificationService.verifyEmail as jest.Mock).mockRejectedValue(error);

    await verifySingleEmail(mockReq as Request, mockRes as Response);

    expect(VerificationService.verifyEmail).toHaveBeenCalledWith('test@example.com');
    expect(logger.error).toHaveBeenCalledWith({ err: error }, 'Error verifying email');
    expect(mockRes.status).toHaveBeenCalledWith(500);
    expect(mockRes.json).toHaveBeenCalledWith({ message: 'Internal Server Error' });
  });
});
