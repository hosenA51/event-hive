import type { RequestHandler } from "express";
import { eventService } from "./event.service";
import type { IUpdateEventPayload } from "./event.interface";

const createEvent: RequestHandler = async (req, res) => {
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
      res.status(400).json({
        success: false,
        message: "All fields are required",
      });
      return;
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
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

const getAllEvents: RequestHandler = async (req, res) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;

    const result = await eventService.getAllEvents(search);

    res.status(200).json({
      success: true,
      message: "Events retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

const getSingleEvent: RequestHandler = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        message: "Invalid event ID",
      });
      return;
    }

    const result = await eventService.getSingleEvent(id);

    if (!result) {
      res.status(404).json({
        success: false,
        message: "Event not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Event retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

const updateEvent: RequestHandler = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        message: "Invalid event ID",
      });
      return;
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
      res.status(400).json({
        success: false,
        message: "Text fields must be non-empty strings",
      });
      return;
    }

    if (date !== undefined) {
      if (typeof date !== "string" || !date.trim() || isNaN(Date.parse(date))) {
        res.status(400).json({
          success: false,
          message: "Invalid event date",
        });
        return;
      }
    }

    if (total_seats !== undefined) {
      if (
        typeof total_seats !== "number" ||
        !Number.isInteger(total_seats) ||
        total_seats <= 0
      ) {
        res.status(400).json({
          success: false,
          message: "Total seats must be a positive integer",
        });
        return;
      }
    }

    if (price !== undefined) {
      if (typeof price !== "number" || !Number.isFinite(price) || price < 0) {
        res.status(400).json({
          success: false,
          message: "Price must be a non-negative number",
        });
        return;
      }
    }

    if (Object.keys(payload).length === 0) {
      res.status(400).json({
        success: false,
        message: "At least one field is required to update",
      });
      return;
    }

    const result = await eventService.updateEvent(id, req.user!.id, payload);

    if (!result) {
      res.status(404).json({
        success: false,
        message: "Event not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: result,
    });
  } catch (error: any) {
    if (error.message === "You are not authorized to update this event") {
      res.status(403).json({
        success: false,
        message: error.message,
      });
      return;
    }

    if (error.message === "Total seats cannot be less than sold tickets") {
      res.status(400).json({
        success: false,
        message: error.message,
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

const deleteEvent: RequestHandler = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        message: "Invalid event ID",
      });
      return;
    }

    const result = await eventService.deleteEvent(
      id,
      req.user!.id,
    );

    if (!result) {
      res.status(404).json({
        success: false,
        message: "Event not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Event deleted successfully",
      data: null,
    });
  } catch (error: any) {
    if (error.message === "You are not authorized to delete this event") {
      res.status(403).json({
        success: false,
        message: error.message,
      });
      return;
    }

    if (error.message === "Cannot delete event with confirmed bookings") {
      res.status(400).json({
        success: false,
        message: error.message,
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

export const eventController = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent,
};
