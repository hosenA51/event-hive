import type { RequestHandler } from "express";
import { eventService } from "./event.service";
import type { IUpdateEventPayload } from "./event.interface";
import { appError } from "../../utils/appError";

const createEvent: RequestHandler = async (req, res, next) => {
  try {
    const { title, description, category, date, location, total_seats, price } =
      req.body;

    if (
      !title ||
      !description ||
      !category ||
      !date ||
      !location ||
      !total_seats ||
      price === undefined
    ) {
      throw new appError(400, "All fields are required");
    }

    const result = await eventService.createEvent(
      {
        title,
        description,
        category,
        date,
        location,
        total_seats,
        price,
      },
      req.user!.id,
    );

    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getAllEvents: RequestHandler = async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;

    const result = await eventService.getAllEvents(search);

    res.status(200).json({
      success: true,
      message: "Events retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getSingleEvent: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new appError(400, "Invalid event ID");
    }

    const result = await eventService.getSingleEvent(id);

    if (!result) {
      throw new appError(404, "Event not found");
    }

    res.status(200).json({
      success: true,
      message: "Event retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const updateEvent: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new appError(400, "Invalid event ID");
    }

    const { title, description, category, date, location, total_seats, price } =
      req.body;

    const payload: IUpdateEventPayload = {};

    if (title !== undefined) payload.title = title;
    if (description !== undefined) payload.description = description;
    if (category !== undefined) payload.category = category;
    if (date !== undefined) payload.date = date;
    if (location !== undefined) payload.location = location;
    if (total_seats !== undefined) payload.total_seats = total_seats;
    if (price !== undefined) payload.price = price;

    if (
      (title !== undefined && (typeof title !== "string" || !title.trim())) ||
      (description !== undefined &&
        (typeof description !== "string" || !description.trim())) ||
      (category !== undefined &&
        (typeof category !== "string" || !category.trim())) ||
      (location !== undefined &&
        (typeof location !== "string" || !location.trim()))
    ) {
      throw new appError(400, "Text fields must be non-empty strings");
    }

    if (date !== undefined) {
      if (typeof date !== "string" || !date.trim() || isNaN(Date.parse(date))) {
        throw new appError(400, "Invalid event date");
      }
    }

    if (total_seats !== undefined) {
      if (
        typeof total_seats !== "number" ||
        !Number.isInteger(total_seats) ||
        total_seats <= 0
      ) {
        throw new appError(400, "Total seats must be a positive integer");
      }
    }

    if (price !== undefined) {
      if (typeof price !== "number" || !Number.isFinite(price) || price < 0) {
        throw new appError(400, "Price must be a non-negative number");
      }
    }

    if (Object.keys(payload).length === 0) {
      throw new appError(400, "At least one field is required to update");
    }

    const result = await eventService.updateEvent(id, req.user!.id, payload);

    if (!result) {
      throw new appError(404, "Event not found");
    }

    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: result,
    });
  } catch (error: any) {
    if (error.message === "You are not authorized to update this event") {
      next(new appError(403, error.message));
      return;
    }

    if (error.message === "Total seats cannot be less than sold tickets") {
      next(new appError(400, error.message));
      return;
    }

    next(error);
  }
};

const deleteEvent: RequestHandler = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new appError(400, "Invalid event ID");
    }

    const result = await eventService.deleteEvent(id, req.user!.id);

    if (!result) {
      throw new appError(404, "Event not found");
    }

    res.status(200).json({
      success: true,
      message: "Event deleted successfully",
      data: null,
    });
  } catch (error: any) {
    if (error.message === "You are not authorized to delete this event") {
      next(new appError(403, error.message));
      return;
    }

    if (error.message === "Cannot delete event with confirmed bookings") {
      next(new appError(400, error.message));
      return;
    }

    next(error);
  }
};

export const eventController = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent,
};
