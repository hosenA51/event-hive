import { Router } from "express";
import { eventController } from "./event.controller";
import { authMiddleware } from "../../middleware/auth.middleware";

const router = Router();

router.get("/", eventController.getAllEvents);
router.get("/:id", eventController.getSingleEvent);

router.post(
  "/",
  authMiddleware.auth,
  authMiddleware.authorize("organizer"),
  eventController.createEvent,
);

router.patch(
  "/:id",
  authMiddleware.auth,
  authMiddleware.authorize("organizer"),
  eventController.updateEvent,
);

router.delete(
  "/:id",
  authMiddleware.auth,
  authMiddleware.authorize("organizer"),
  eventController.deleteEvent,
);

export const eventRoutes = router;
