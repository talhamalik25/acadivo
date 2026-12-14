import { Request, Response, NextFunction } from "express";
import { ZodSchema, ZodError } from "zod";
import { sendError } from "../utils/response.util";

export const validate =
  (schema: ZodSchema, source: "body" | "query" = "body") =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payload = source === "query" ? req.query : req.body;
      const parsed = await schema.parseAsync(payload);
      if (source === "query") (req as any).validatedQuery = parsed;
      else req.body = parsed;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const errorMessages = error.issues.map((err) =>
          `${err.path.join(".")}: ${err.message}`.replace(/^: /, ""),
        );
        return sendError(
          res,
          errorMessages[0] || "Please review the submitted information.",
          400,
          errorMessages,
        );
      }
      return sendError(res, "Invalid request payload", 400);
    }
  };
