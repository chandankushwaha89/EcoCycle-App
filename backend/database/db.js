import mongoose from "mongoose";

const connectDB = async () => {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
    if (!uri) {
        console.error("Database Connection Failed: MONGODB_URI (or MONGO_URI) is not defined");
        process.exit(1);
    }

    try {
       await mongoose.connect(uri);
       console.log("Database Connected Successfully");
    } catch(e) {
      console.error("Database Connection Failed: " + e.message);
      process.exit(1);
    }
};

export default connectDB;