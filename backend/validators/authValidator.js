import { z } from "zod";

const normalizedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "Invalid email format" }));

export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, { message: "Name must have at least 3 characters" })
    .max(30, { message: "Name must have at most 30 characters" }),
  email: normalizedEmailSchema,
  password: z
    .string()
    .min(8, { message: "Password must be at least 8 characters" })
    .refine(
      (val) => /[A-Z]/.test(val) && /[a-z]/.test(val) && /[0-9]/.test(val) && /[^A-Za-z0-9]/.test(val),
      { message: "Password must have 1 uppercase, 1 lowercase, 1 number & 1 special character" }
    ),
  phone: z
    .string()
    .trim()
    .refine((val) => /^[0-9]{10}$/.test(val), { message: "Phone number must be exactly 10 digits" }),
});

export const loginSchema = z.object({
  email: normalizedEmailSchema,
  password: z.string().min(1, { message: "Password is required" }),
});