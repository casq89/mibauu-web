import type { NextRequest } from 'next/server';
import type { z } from 'zod';
import { badRequest } from './errors';

/** Validates `input` against `schema`, throwing a 400 with the first issue on failure. */
export const validate = <S extends z.ZodType>(
  schema: S,
  input: unknown
): z.infer<S> => {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join('.');
    throw badRequest(field ? `${field}: ${issue.message}` : issue.message);
  }
  return result.data;
};

export const readJson = async (req: NextRequest): Promise<unknown> => {
  try {
    return await req.json();
  } catch {
    throw badRequest('Request body must be valid JSON');
  }
};

export const readFormData = async (req: NextRequest): Promise<FormData> => {
  try {
    return await req.formData();
  } catch {
    throw badRequest('Request body must be multipart/form-data');
  }
};

/** Returns the form fields as a plain object, excluding file entries. */
export const formFields = (formData: FormData) => {
  const fields: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (typeof value === 'string') fields[key] = value;
  });
  return fields;
};

/**
 * Returns the uploaded file for `key`, or null when absent. The web client always sends
 * an `image` field; on updates without a new image it is a string, which is ignored.
 */
export const formFile = (formData: FormData, key: string): File | null => {
  const value = formData.get(key);
  return value instanceof File && value.size > 0 ? value : null;
};
