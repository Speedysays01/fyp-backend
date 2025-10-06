// models/Candidate.js
import mongoose from "mongoose";

const candidateSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  fathersName: {
    type: String,
    // required: true,
  },
  mobileNumber: {
    type: String,
    // required: true,
  },
  category: {
    type: String,
    enum: ["General", "OBC", "SC", "ST", "Other"],
    // required: true,
  },
  address: {
    type: String,
    // required: true,
  },
  email: {
    type: String,
    // required: true,
    // unique: true,
  },
  faceImages: {
    type: [String], // array of image URLs or base64 strings
    validate: [(val) => val.length === 2, "Exactly two face images required"],
    required: true,
  },
  authenticity: {
    type: String,
    enum: ["Real", "Spoof"],
    default: "Spoof", // optional, can leave undefined if needed
  },
}, {
  timestamps: true,
});

const Candidate = mongoose.model("Candidate", candidateSchema);

export default Candidate;
