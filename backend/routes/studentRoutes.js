const express = require("express");
const mongoose = require("mongoose");

const Student = require("../models/Student");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// All student routes require authentication
router.use(authMiddleware);

// Only these fields are ever taken from the client (no mass-assignment).
function cleanPayload(body = {}) {
  return {
    name: typeof body.name === "string" ? body.name.trim() : "",
    email: typeof body.email === "string" ? body.email.trim().toLowerCase() : "",
    age: body.age === "" || body.age === undefined ? body.age : Number(body.age),
    course: typeof body.course === "string" ? body.course.trim() : "",
  };
}

function handleError(res, error, fallback) {
  if (error.code === 11000) {
    return res.status(409).json({ message: "A student with this email already exists" });
  }
  if (error.name === "ValidationError") {
    return res.status(400).json({ message: error.message });
  }
  return res.status(500).json({ message: fallback });
}

// CREATE
router.post("/", async (req, res) => {
  try {
    const data = cleanPayload(req.body);

    if (!data.name || !data.email || !data.age || !data.course) {
      return res.status(400).json({
        message: "All fields are required"
      });
    }

    const student = await Student.create(data);

    res.status(201).json({
      message: "Student created successfully",
      data: student
    });
  } catch (error) {
    handleError(res, error, "Failed to create student");
  }
});

// READ (newest first)
router.get("/", async (req, res) => {
  try {
    const students = await Student.find().sort({ createdAt: -1 });

    res.status(200).json({
      data: students
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch students"
    });
  }
});

// READ ONE
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid student ID" });
    }
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        message: "Student not found"
      });
    }

    res.status(200).json({
      data: student
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch student" });
  }
});

// UPDATE
router.put("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid student ID" });
    }
    const student = await Student.findByIdAndUpdate(
      req.params.id,
      cleanPayload(req.body),
      {
        new: true,
        runValidators: true
      }
    );

    if (!student) {
      return res.status(404).json({
        message: "Student not found"
      });
    }

    res.status(200).json({
      message: "Student updated successfully",
      data: student
    });
  } catch (error) {
    handleError(res, error, "Failed to update student");
  }
});

// DELETE
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid student ID" });
    }
    const student = await Student.findByIdAndDelete(req.params.id);

    if (!student) {
      return res.status(404).json({
        message: "Student not found"
      });
    }

    res.status(200).json({
      message: "Student deleted successfully"
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete student" });
  }
});

module.exports = router;
