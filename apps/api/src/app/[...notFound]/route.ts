import { publicRoute } from "@/lib/http/route";
import { AppError } from "@/errors/app-error";

// Unknown paths answer with the standard JSON error envelope instead of an HTML page.
const notFound = publicRoute(async () => {
  throw new AppError("NOT_FOUND");
});

export {
  notFound as GET,
  notFound as POST,
  notFound as PATCH,
  notFound as PUT,
  notFound as DELETE,
};
