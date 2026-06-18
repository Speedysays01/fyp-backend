import express from "express";
import Candidate from "../models/Candidate.js";
import nodemailer from "nodemailer";
import axios from "axios";

const router = express.Router();

/**
 * GET /api/admin/candidates
 * Fetch all candidate details (for admin dashboard)
 */
router.get("/candidates", async (req, res) => {
  try {
    const candidates = await Candidate.find().sort({ createdAt: -1 });
    res.status(200).json(candidates);
  } catch (err) {
    console.error("❌ Error fetching candidates:", err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/admin/faces
 * Fetch only name + face images (for FaceRecognition.jsx)
 */
router.get("/faces", async (req, res) => {
  try {
    const candidates = await Candidate.find({}, "name faceImages authenticity");

    const formattedData = candidates.map((cand) => ({
      label: cand.name,
      images: cand.faceImages,
      authenticity: cand.authenticity,
    }));

    res.status(200).json(formattedData);
  } catch (err) {
    console.error("❌ Error fetching faces:", err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * DELETE /api/admin/delete/:id
 * Delete a candidate (optional, for admin control)
 */
router.delete("/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Candidate.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: "Candidate not found" });
    }
    res.status(200).json({ message: "Candidate deleted successfully" });
  } catch (err) {
    console.error("❌ Error deleting candidate:", err.message);
    res.status(500).json({ error: err.message });
  }
});


const verifyImageFromUrl = async (url) => {
  try {
    const response = await axios.post(
      "http://localhost:8000/predict",
      new URLSearchParams({ image_url: url }),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );
    return response.data.result; // "Real" or "Spoof"
  } catch (err) {
    console.error(`❌ Error verifying image (${url}):`, err.response?.data || err.message);
    return "Spoof"; // Fail-safe
  }
};



// Update attendance with adminAuthenticity
// POST /api/admin/attendance
// Body: { label: "Surabhi", adminAuthenticity: "Real" }
router.post("/attendance", async (req, res) => {
  const { label, adminAuthenticity } = req.body;

  if (!label) {
    return res.status(400).json({ message: "Label is required" });
  }

  try {
    const candidate = await Candidate.findOne({ name: label });
    if (!candidate) {
      return res.status(404).json({ message: "Candidate not found" });
    }

    // Update attendance only if anti-spoofing passed
    candidate.adminAuthenticity = adminAuthenticity || "Spoof";
  
    if (adminAuthenticity === "Real") {
      candidate.attendance = "Present";

      const esp32IP = process.env.LED_GREEN; // Replace with your ESP32 static IP
        try {
          await axios.get(esp32IP);
          console.log("✅ LED triggered on ESP32");
        } catch (ledErr) {
          console.error("❌ Failed to trigger ESP32 LED:", ledErr.message);
        }
    }

    await candidate.save();

    return res.json({
      message: `${label} marked as ${candidate.attendance}`,
      adminAuthenticity: candidate.adminAuthenticity
    });
  } catch (err) {
    console.error("Error updating attendance:", err);
    return res.status(500).json({ message: "Server error" });
  }
});











const otpStore = {};

// Merged route: find candidate + send OTP
router.post("/verify", async (req, res) => {
  try {
    const { stdCode, name } = req.body;

    if (!stdCode) {
      return res.status(400).json({ message: "stdCode is required" });
    }

    // Step 1: Find candidate
    const query = { stdCode };
    if (name) query.name = new RegExp(`^${name}$`, "i");

    const candidate = await Candidate.findOne(query).select(
      "name fathersName mobileNumber category address email stdCode"
    );

    if (!candidate) {
      return res.status(404).json({ message: "Candidate not found" });
    }

    // Step 2: Generate OTP and store it temporarily
    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    otpStore[candidate.email] = otp;

    // Step 3: Send OTP email
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: "nirmaan.cyborg@gmail.com",
        pass: "phylcgvdwlgknlqt", // app password
      },
    });

    const mailOptions = {
      from: "nirmaan.cyborg@gmail.com",
      to: candidate.email,
      subject: "OTP for Hall Ticket Verification - Exam Portal",
      text: `Dear ${candidate.name},

We received a request to verify your identity for viewing/downloading your hall ticket.

Your One-Time Password (OTP) is: ${otp}

Please enter this OTP in the portal to proceed.

This OTP will expire in 10 minutes.

Best regards,
Zeal College Exam Portal
(Department of Electronics & Telecommunication)
`,
    };

    transporter.sendMail(mailOptions, (error, info) => {
      if (error) {
        console.error("Error sending OTP email:", error);
        return res.status(500).json({
          message: "Candidate found, but failed to send OTP email.",
        });
      } else {
        console.log(`📧 OTP sent to ${candidate.email}: ${otp}`);
        return res.status(200).json({
          message: "Candidate found and OTP sent successfully!",
          candidate,
        });
      }
    });
  } catch (err) {
    console.error("Error in /verify:", err);
    res.status(500).json({ message: "Server error" });
  }
});





// 3️⃣ Verify OTP
router.post("/verify-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: "Email and OTP required" });
    }

    if (otpStore[email] && otpStore[email] === otp) {
      delete otpStore[email];
      return res.status(200).json({ verified: true });
    }

    res.status(400).json({ verified: false, message: "Invalid or expired OTP" });
  } catch (err) {
    console.error("Error in /verify-otp:", err);
    res.status(500).json({ message: "Server error" });
  }
});




router.get("/hallticket/:stdCode", async (req, res) => {
  try {
    const { stdCode } = req.params;

    if (!stdCode) {
      return res.status(400).json({ message: "stdCode is required" });
    }

    // find candidate by stdCode
    const candidate = await Candidate.findOne({ stdCode }).select(
      "name fathersName mobileNumber category address email stdCode"
    );

    if (!candidate) {
      return res.status(404).json({ message: "Candidate not found" });
    }

    // generate hallTicketNo (for display purpose)
    const hallTicketNo = `ZCOER${candidate.stdCode}`;

    // create hall ticket response
    const hallTicketData = {
      name: candidate.name,
      fathersName: candidate.fathersName,
      mobileNumber: candidate.mobileNumber,
      category: candidate.category,
      address: candidate.address,
      email: candidate.email,
      stdCode: candidate.stdCode,
      hallTicketNo,
      testDate: "08/10/2025",
      testDay: "Sunday",
      testTime: "10.00 AM To 1.00 PM",
      centerName: "Blossom Public High School",
      centerAddress: "Katraj, Pune, Maharashtra",
      centerPhone: "1231231231",
    };

    res.json(hallTicketData);
  } catch (error) {
    console.error("Error fetching hall ticket:", error);
    res.status(500).json({ message: "Server error" });
  }
});



router.post("/hallticket", async (req, res) => {
  try {
    const { stdCode } = req.body;
    if (!stdCode) return res.status(400).json({ message: "Student code required" });

    const candidate = await Candidate.findOne({ stdCode }).select(
      "name fathersName mobileNumber category address hallTicketNo faceImages"
    );

    if (!candidate) return res.status(404).json({ message: "Candidate not found" });

    res.json(candidate);
  } catch (err) {
    console.error("Error fetching hall ticket:", err);
    res.status(500).json({ message: "Server error" });
  }
});







// GET /api/spoof-records
router.get("/spoof-records", async (req, res) => {
  try {
    const spoofRecords = await Candidate.find({
      $or: [
        { authenticity: "Spoof" },
        { adminAuthenticity: "Spoof" }
      ]
    });

    if (!spoofRecords.length) {
      return res.status(404).json({ message: "No spoof records found" });
    }

    res.status(200).json(spoofRecords);
  } catch (error) {
    console.error("Error fetching spoof records:", error);
    res.status(500).json({ message: "Server error", error });
  }
});


export default router;
