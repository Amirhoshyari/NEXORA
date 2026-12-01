
"use strict";

/* =================================
   NEXORA - AUTH MIDDLEWARE
================================= */

const jwt = require("jsonwebtoken");

// بررسی اعتبار توکن کاربر
function authMiddleware(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "برای دسترسی ابتدا وارد حساب کاربری شو."
            });
        }

        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                message: "توکن ارسال نشده است."
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // ذخیره اطلاعات کاربر در درخواست
        req.user = {
            id: decoded.id,
            email: decoded.email
        };

        next();

    } catch (error) {
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                message: "نشست شما منقضی شده است. دوباره وارد شوید."
            });
        }

        return res.status(401).json({
            message: "توکن معتبر نیست."
        });
    }
}

module.exports = authMiddleware;
