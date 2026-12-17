import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { DomainException } from '../exceptions/domain.exception';
import { ZodValidationException } from 'nestjs-zod';
import {
  requestTrace,
  routeTemplate,
  SecurityThrottle,
} from '../../security/request-security';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Something went wrong';
    let code = 'INTERNAL_ERROR';
    let details: any[] | undefined = undefined;

    // 1. Handle Domain Exceptions (custom exceptions extending DomainException)
    if (exception instanceof DomainException) {
      status = exception.getStatus();
      message = exception.message;
      code = exception.code;
    }
    // 2. Zod validation errors (nestjs-zod)
    else if (exception instanceof ZodValidationException) {
      status = HttpStatus.BAD_REQUEST;
      code = 'VALIDATION_ERROR';
      message = 'Validation failed';
      const zodError = exception.getZodError() as {
        issues: Array<{ path: (string | number)[]; message: string }>;
      };
      details = zodError.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
    }
    // 3. Other standard HttpExceptions (including legacy class-validator style)
    else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse() as any;

      message =
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : exceptionResponse.message || exception.message;

      if (status === HttpStatus.BAD_REQUEST && Array.isArray(message)) {
        details = message;
        message = 'Validation failed';
        code = 'VALIDATION_ERROR';
      } else {
        code = this.getCodeFromStatus(status);
        if (Array.isArray(message)) {
          message = message.join(', ');
        }
      }
      // Preserve structured domain validation through the shared API envelope.
      const structured = exception.getResponse();
      if (
        typeof structured === 'object' &&
        structured !== null &&
        'code' in structured &&
        typeof structured.code === 'string' &&
        'issues' in structured &&
        Array.isArray(structured.issues)
      ) {
        code = structured.code;
        details = structured.issues;
      }
    }
    // 4. Mongoose/MongoDB errors
    else if (
      exception?.name === 'MongoServerError' &&
      exception.code === 11000
    ) {
      status = HttpStatus.CONFLICT;
      code = 'DUPLICATE_KEY';
      const keyPattern = exception.keyPattern
        ? Object.keys(exception.keyPattern).join(', ')
        : 'unknown field';
      message = `${keyPattern} already in use`;
    } else if (exception?.name === 'ValidationError') {
      status = HttpStatus.BAD_REQUEST;
      code = 'VALIDATION_ERROR';
      message = 'Mongoose validation failed';
      details = Object.values(exception.errors).map((err: any) => err.message);
    } else if (exception?.name === 'CastError') {
      status = HttpStatus.BAD_REQUEST;
      code = 'INVALID_ID';
      message = 'Invalid ID format';
    } else {
      // 4. Any other unhandled/unexpected error
      this.logger.error(
        JSON.stringify({
          event: 'http.unhandled_error',
          requestId: requestTrace()?.id,
          route: routeTemplate(request),
        }),
      );
    }

    const errorPayload: any = {
      message,
      code,
    };
    if (details) {
      errorPayload.details = details;
    }
    const requestId = requestTrace()?.id;
    if (requestId) errorPayload.requestId = requestId;
    if (exception instanceof SecurityThrottle) {
      response.setHeader('Retry-After', exception.retryAfter);
      response.setHeader('Cache-Control', 'no-store');
      errorPayload.retryAfter = exception.retryAfter;
    }

    response.status(status).json({
      success: false,
      error: errorPayload,
      timestamp: new Date().toISOString(),
      path: routeTemplate(request),
    });
  }

  private getCodeFromStatus(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'RATE_LIMIT_EXCEEDED';
      default:
        return 'INTERNAL_ERROR';
    }
  }
}
