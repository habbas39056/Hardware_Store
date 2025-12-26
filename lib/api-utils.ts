/**
 * API response utility functions
 */

/**
 * Standardized success response format
 * @param data The data to return in the response
 * @param message Optional message to include
 * @returns Standardized success response object
 */
export function successResponse(data: any, message?: string) {
  return {
    success: true,
    data,
    message: message || 'Request successful',
  };
}

/**
 * Standardized error response format
 * @param error The error message or error object
 * @param code Optional error code
 * @param statusCode Optional HTTP status code
 * @returns Standardized error response object
 */
export function errorResponse(error: string | Error, code?: string, statusCode?: number) {
  return {
    success: false,
    error: typeof error === 'string' ? error : error.message,
    code: code || 'INTERNAL_ERROR',
    statusCode: statusCode || 500,
  };
}

/**
 * Create a standardized API response
 * @param data The data to return or error object
 * @param success Whether the request was successful
 * @param message Optional message to include
 * @returns Standardized API response object
 */
export function createApiResponse(data: any, success: boolean = true, message?: string) {
  if (success) {
    return {
      success: true,
      data,
      message: message || 'Request successful',
    };
  } else {
    return {
      success: false,
      error: typeof data === 'string' ? data : (data as any)?.message || 'An error occurred',
      message: message || 'Request failed',
    };
  }
}

/**
 * Handle API errors with consistent format
 * @param error The error to handle
 * @param fallbackMessage Fallback message if error is not available
 * @returns Standardized error response
 */
export function handleApiError(error: any, fallbackMessage: string = 'Internal server error') {
  console.error('API Error:', error);

  // Determine the appropriate error message
  let errorMessage = fallbackMessage;
  let errorCode = 'INTERNAL_ERROR';
  let statusCode = 500;

  if (error?.message) {
    errorMessage = error.message;
  } else if (typeof error === 'string') {
    errorMessage = error;
  }

  // Check for specific error types and set appropriate status codes
  if (error?.code) {
    errorCode = error.code;
  }

  // Common error patterns
  if (errorMessage.toLowerCase().includes('unauthorized') || errorMessage.toLowerCase().includes('auth')) {
    statusCode = 401;
    errorCode = 'UNAUTHORIZED';
  } else if (errorMessage.toLowerCase().includes('forbidden')) {
    statusCode = 403;
    errorCode = 'FORBIDDEN';
  } else if (errorMessage.toLowerCase().includes('not found')) {
    statusCode = 404;
    errorCode = 'NOT_FOUND';
  } else if (errorMessage.toLowerCase().includes('validation') || errorMessage.toLowerCase().includes('invalid')) {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
  }

  return {
    success: false,
    error: errorMessage,
    code: errorCode,
    statusCode,
  };
}

/**
 * Validate request body against required fields
 * @param body The request body to validate
 * @param requiredFields Array of required field names
 * @returns Object with isValid boolean and errors array
 */
export function validateRequestBody(body: any, requiredFields: string[]) {
  const errors: string[] = [];

  for (const field of requiredFields) {
    if (body[field] === undefined || body[field] === null || body[field] === '') {
      errors.push(`Missing required field: ${field}`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Paginate data for API responses
 * @param data The data to paginate
 * @param page Current page number (1-indexed)
 * @param limit Number of items per page
 * @returns Paginated data with metadata
 */
export function paginateData(data: any[], page: number = 1, limit: number = 20) {
  const offset = (page - 1) * limit;
  const paginatedData = data.slice(offset, offset + limit);

  return {
    data: paginatedData,
    pagination: {
      page,
      limit,
      total: data.length,
      pages: Math.ceil(data.length / limit),
      hasMore: offset + limit < data.length,
    },
  };
}