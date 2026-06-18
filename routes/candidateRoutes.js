import express from "express";
import axios from "axios";
import upload from "../config/multer.js";
import cloudinary from "../config/cloudinary.js";
import Candidate from "../models/Candidate.js";
import nodemailer from "nodemailer";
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
// router.post("/register", upload.array("faceImages", 2), async (req, res) => {
//   try {
//     const { name, fathersName, mobileNumber, category, address, email } = req.body;

//     // Step 1: Upload to Cloudinary
//     const cloudinaryUrls = await Promise.all(
//       req.files.map(async (file) => {
//         const url = await uploadToCloudinary(file.path);
//         fs.unlink(file.path, () => {}); // delete temp file
//         return url;
//       })
//     );

//     // Step 2: Send each to microservice
//     const results = await Promise.all(
//       cloudinaryUrls.map(async (url, i) => {
//         const result = await verifyImageFromUrl(url);
//         console.log(`🔍 Image ${i + 1} result: ${result}`);
//         return result;
//       })
//     );

//     // Step 3: Decide authenticity
//     const realCount = results.filter((r) => r === "Real").length;
//     const authenticity = realCount === 2 ? "Real" : "Spoof";

//     console.log(`🧠 Final decision for candidate ${email}: ${authenticity}`);

//     // Step 4: Save to DB
//     const candidate = new Candidate({
//       name,
//       fathersName,
//       mobileNumber,
//       category,
//       address,
//       email,
//       faceImages: cloudinaryUrls,
//       authenticity,
//     });

//     await candidate.save();
//     res.status(201).json({ message: "Candidate registered", candidate });
//   } catch (err) {
//     console.error("❌ Registration error:", err.message);
//     res.status(500).json({ error: err.message });
//   }
// });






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

    // Step 4: Generate 4-digit student code
    const stdCode = Math.floor(1000 + Math.random() * 9000); // 1000-9999

    // Step 5: Save to DB
    const candidate = new Candidate({
      name,
      fathersName,
      mobileNumber,
      category,
      address,
      email,
      faceImages: cloudinaryUrls,
      authenticity,
      stdCode, // new field
    });

    await candidate.save();

    // Step 6: Send email with student code
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: "nirmaan.cyborg@gmail.com",
        pass: "phylcgvdwlgknlqt",
      },
    });

    const mailOptions = {
      from: "nirmaan.cyborg@gmail.com",
      to: email,
      subject: "Registration Confirmation - Exam Portal",
      text: `Dear ${name},

Your registration for the exam was successful.

Here are your details:
- Name: ${name}
- Student Code: ${stdCode} (Please remember this; it will be required to download your hall ticket)

Please keep this code safe.
`,
    };

    transporter.sendMail(mailOptions, async(error, info) => {
      if (error) {
        console.error("Error sending email:", error);
        return res.status(201).json({
          message: "Candidate registered, but failed to send email.",
          candidate,
        });
      } else {
        console.log("Email sent:", info.response);
        
          
  const esp32IP = process.env.LED_BLUE; // Replace with your ESP32 static IP
        try {
          await axios.get(esp32IP);
          console.log("✅ LED triggered on ESP32");
        } catch (ledErr) {
          console.error("❌ Failed to trigger ESP32 LED:", ledErr.message);
        }
        return res.status(201).json({
          message: "Candidate registered successfully and email sent!",
          candidate,
        });



      

      }
    });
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
