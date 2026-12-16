import express from 'express';
import { forgotPassword, resetPassword, verifyOTP } from '../controllers/forgotPasswordController.js';

const router = express.Router();

// Test endpoint
router.get('/test', (req, res) => {
    res.json({ success: true, message: 'Forgot password routes are working!' });
});

// Request password reset (sends OTP)
router.post('/forgot-password', forgotPassword);

// Verify OTP
router.post('/verify-otp', verifyOTP);

// Reset password with OTP
router.post('/reset-password', resetPassword);

export default router;
