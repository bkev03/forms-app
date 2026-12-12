import dotenv from "dotenv";
import { createApp } from "./app.js";
import { connectToDB } from "./config/dbConnect.js";

dotenv.config();

const PORT = process.env.PORT || 5001;

connectToDB();

const app = createApp();

app.listen(PORT, () => {
    console.log(`Server started on PORT: ${PORT}`);
});
