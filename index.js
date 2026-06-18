import express from "express";
import dotenv from "dotenv";
import mongoose from "mongoose";
import cors from "cors";
import candidateRoutes from "./routes/candidateRoutes.js";
import AdminRoutes from "./routes/AdminRoutes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use("/api/candidates", candidateRoutes);
app.use("/api/admin", AdminRoutes);

mongoose.connect(process.env.MONGO_URI)
.then(() => {
  console.log("MongoDB connected");

  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });

})
.catch(err => console.log("MongoDB Error:", err));








// import express from "express";
// import dotenv from "dotenv";
// import mongoose from "mongoose";
// import cors from "cors";
// import candidateRoutes from "./routes/candidateRoutes.js";
// import AdminRoutes from "./routes/AdminRoutes.js"
// dotenv.config();

// const app = express();
// const PORT = process.env.PORT || 5000;

// app.use(cors());
// app.use(express.json());
// app.use("/api/candidates", candidateRoutes);
// app.use("/api/admin", AdminRoutes);

// mongoose.connect(process.env.MONGO_URI, {
//   useNewUrlParser: true,
//   useUnifiedTopology: true,
// }).then(() => {
//   console.log("MongoDB connected");
//   app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
// }).catch(err => console.log(err));
