import express from "express";
import axios from "axios";
import upload from "../config/multer.js";
import cloudinary from "../config/cloudinary.js";
import Candidate from "../models/Candidate.js";
import fs from "fs";

const router = express.Router();

// Helper: Upload to Cloudinary
const uploadToCloudinary = async (localPath) => {
  try {
    const result = await cloudinary.uploader.upload(localPath, {
      folder: "exam-auth-faces",
    });
    return result.secure_url;
  } catch (err) {
    throw new Error("Cloudinary upload failed: " + err.message);
  }
};

// Helper: Verify using FastAPI (Cloudinary URL)
const verifyImageFromUrl = async (url) => {
  try {
    const response = await axios.post(
      "http://localhost:8000/predict",
      new URLSearchParams({ image_url: url }), // x-www-form-urlencoded
      {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      }
    );
    return response.data.result;
  } catch (err) {
    console.error(`❌ Error verifying image (${url}):`, err.response?.data || err.message);
    return "Spoof"; // Fail-safe
  }
};

// POST /register
router.post("/register", upload.array("faceImages", 2), async (req, res) => {
  try {
    const { name, fathersName, mobileNumber, category, address, email } = req.body;

    // Step 1: Upload to Cloudinary
    const cloudinaryUrls = await Promise.all(
      req.files.map(async (file) => {
        const url = await uploadToCloudinary(file.path);
        fs.unlink(file.path, () => {}); // delete temp file
        return url;
      })
    );

    // Step 2: Send each to microservice
    const results = await Promise.all(
      cloudinaryUrls.map(async (url, i) => {
        const result = await verifyImageFromUrl(url);
        console.log(`🔍 Image ${i + 1} result: ${result}`);
        return result;
      })
    );

    // Step 3: Decide authenticity
    const realCount = results.filter((r) => r === "Real").length;
    const authenticity = realCount === 2 ? "Real" : "Spoof";

    console.log(`🧠 Final decision for candidate ${email}: ${authenticity}`);

    // Step 4: Save to DB
    const candidate = new Candidate({
      name,
      fathersName,
      mobileNumber,
      category,
      address,
      email,
      faceImages: cloudinaryUrls,
      authenticity,
    });

    await candidate.save();
    res.status(201).json({ message: "Candidate registered", candidate });
  } catch (err) {
    console.error("❌ Registration error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

export default router;














// import express from "express";
// import upload from "../config/multer.js";
// import Candidate from "../models/Candidate.js";

// const router = express.Router();

// // POST route to save candidate with 2 images
// router.post("/register", upload.array("faceImages", 2), async (req, res) => {
//   try {
//     const { name, fathersName, mobileNumber, category, address, email } = req.body;

//     const faceImageUrls = req.files.map(file => file.path); // cloudinary image URLs

//     const candidate = new Candidate({
//       name,
//       fathersName,
//       mobileNumber,
//       category,
//       address,
//       email,
//       faceImages: faceImageUrls,
//     });

//     await candidate.save();
//     res.status(201).json({ message: "Candidate registered", candidate });

//   } catch (err) {
//     res.status(500).json({ error: err.message });
//   }
// });

// export default router;
