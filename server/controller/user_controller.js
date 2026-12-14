import sendEmail from "../config/sendEmail.js";
import UserModel from "../models/user_model.js";
import bcryptjs from 'bcryptjs'
import verifyEmailTemplate from "../utils/verifyEmailTemaplate.js";
import generatedAccessToken from "../utils/generatedAccessToken.js";
import generatedRefreshToken from "../utils/generatedRefreshToken.js";
import uploadImageClodinary from "../utils/uploadimageCloudinary.js";
import generateOtp from "../utils/generateOtp.js";
import forgotPasswordTemplet from "../utils/forgotpasswordTemplet.js";
import { request, response } from "express";
import jwt from 'jsonwebtoken'
import oauth2client from "../utils/googleConfig.js";
import axios from "axios";

export async function registerUserController(request, response) {
    try {
        const { name, email, password } = request.body

        if (!name || !email || !password) {
            return response.status(400).json({
                message: "provide email, name, password",
                error: true,
                success: false
            })
        }

        let user = await UserModel.findOne({ email }).select("+password");
        console.log(user);
        if (user && user.password) {
            return response.status(409).json({
                message: "Email is already registered. Please login.",
                error: true,
                success: false
            });
        }

        const salt = await bcryptjs.genSalt(10);
        const hashPassword = await bcryptjs.hash(password, salt)

        if(user && !user.password){
            user = await UserModel.findOneAndUpdate(
                { email },
                {
                    $set: {
                        name,
                        password: hashPassword
                    }
                },
                { new: true }
            );
        }
        else{
            const newUser = new UserModel({
                name,
                email,
                password: hashPassword,
                authProvider: "local"
            });
            user = await newUser.save();
        }


        // const newUser = new UserModel(payload)
        // const save = await newUser.save()

        const verifyEmailUrl = `${process.env.FRONTEND_URL}/verify-email?code=${user?._id}`
        const verifyEmail = await sendEmail({
            sendTo: email,
            subject: "Verify email from binkeyit",
            html: verifyEmailTemplate({
                name,
                url: verifyEmailUrl
            })
        })

        return response.json({
            message: "User register successfully",
            error: false,
            success: true,
            // data: user
        })


    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }
}

export async function verifyEmailController(request, response) {
    try {
        const { code } = request.body
        console.log(code);

        const user = await UserModel.findOne({ _id: code })

        if (!user) {
            return response.status(400).json({
                message: "Invalid code",
                error: true,
                success: false
            })
        }

        const updateUser = await UserModel.updateOne({ _id: code }, {
            verify_email: true
        })

        return response.json({
            message: "verify email done",
            error: false,
            success: true
        })
    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }
}

export async function loginController(request, response) {
    try {
        const { email, password } = request.body

        if (!email || !password) {
            return response.status(500).json({
                message: "Provide email, password",
                error: true,
                success: false
            })
        }
        const modifyEmail = email.trim().toLowerCase();
        console.log("modifyEmail:- ",modifyEmail);
        const user = await UserModel.findOne({email}).select("+password");
        console.log("user:- ",user);
        if (!user) {
            return response.status(500).json({
                message: "User not register",
                error: true,
                success: false
            })
        }

        if(user && !user.password){
            return response.status(401).json({
                message: "This account uses Google. Continue with Google",
                error: true,
                success: false
            })
        }

        if (user.status !== "Active") {
            return response.status(400).json({
                message: "Contact to Admin",
                error: true,
                success: false
            })
        }
        // if(!user.verify_email){
        //     return response.status(400).json({
        //         message: "User not verified",
        //         error: true,
        //         success: false
        //     })
        // }

        const checkPassword = await bcryptjs.compare(password, user.password)

        if (!checkPassword) {
            return response.status(400).json({
                message: "Check your Password",
                error: true,
                success: false
            })
        }

        const accessToken = await generatedAccessToken(user._id)
        const refreshToken = await generatedRefreshToken(user._id)

        const cookiesOption = {
            httpOnly: true,
            secure: true,
            sameSite: "None"
        }
        response.cookie('accessToken', accessToken, cookiesOption)
        response.cookie('refreshToken', refreshToken, cookiesOption)

        const updateUser = await UserModel.findByIdAndUpdate(user._id,{last_login_date: new Date()})

        return response.json({
            message: "Login successfully",
            error: false,
            success: true,
            data: {
                accessToken,
                refreshToken
            }
        })

    } catch (error) {
        return response.status(400).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }
}

export async function logoutController(request, response) {
    try {
        const userid = request.userId

        const cookiesOption = {
            httpOnly: true,
            secure: true,
            sameSite: "None"
        }
        response.clearCookie("accessToken", cookiesOption)
        response.clearCookie("refreshToken", cookiesOption)

        const removeRefershToken = await UserModel.findByIdAndUpdate(userid, {
            refreshToken: ""
        })

        return response.json({
            message: "logout successfully",
            error: false,
            success: true
        })
    } catch (error) {
        return response.status(400).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }
}

export async function uploadAvatar(request, response) {
    try {
        const userId = request.userId
        const image = request.file
        console.log("userId:- ",userId);
        
        const upload = await uploadImageClodinary(image)
        console.log("upload:- ",upload);
        
        const uploadUser = await UserModel.findByIdAndUpdate(userId, {
            avatar: upload.url
        })
        console.log("Image:- ",image);

        return response.json({
            message: "upload profile",
            data: {
                _id : userId,
                avatar : upload.url
            },
            error: false,
            success: true
        })


    } catch (error) {
        return response.status(400).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }

}

export async function updateUserDetails(request, response) {
    try {
        const userId = request.userId;

        const { name, email, mobile, password } = request.body

        let hashPassword = ""

        if (password) {
            const salt = await bcryptjs.genSalt(10);
            hashPassword = await bcryptjs.hash(password, salt)
        }

        if (name === "" || email === "") {
            return response.status(400).json({
                message: "Enter name and email",
                error: true,
                success: false
            })
        }

        const updateUser = await UserModel.findByIdAndUpdate(userId, {
            ...(name && {name: name}),
            ...(email && { email: email }),
            ...(mobile && {mobile: mobile}),
            ...(password && {password: password})
        })
        return response.json({
            message: "Update Successfully",
            data: updateUser,
            error: false,
            success: true
        })

    } catch (error) {
        return response.status(400).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }
}

export async function forgotPasswordController(request, response) {
    try {
        const { email } = request.body;

        const user = await UserModel.findOne({ email })

        if (!user) {
            return response.status(400).json({
                message: "Invalid email",
                error: true,
                success: false
            })
        }
        const otp = generateOtp()
        const expiretime = new Date() + 60 * 60 * 1000

        const update = await UserModel.findByIdAndUpdate(user._id, {
            forgot_password_otp: otp,
            forgot_password_expiry: new Date(expiretime).toISOString()
        })

        await sendEmail({
            sendTo: email,
            subject: "forgot Password from binkeyit",
            html: forgotPasswordTemplet({
                name: user.name,
                otp: otp
            })
        })

        return response.json({
            message: "check your email",
            error: false,
            success: true
        })

    } catch (error) {
        return response.status(400).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }
}

export async function verifyForgotPasswordOtp(request, response) {
    try {
        const { email, otp } = request.body

        if (!email || !otp) {
            return reponse.status(400).json({
                message: "Provide required field email, otp",
                error: true,
                success: false
            })
        }

        const user = await UserModel.findOne({ email })
        if (!user) {
            return response.status(400).json({
                message: "Invalid email",
                error: true,
                success: false
            })
        }

        const currentTime = new Date().toISOString()

        if (user.forgot_password_expiry < currentTime) {
            return response.status(400).json({
                message: "Your OTP has been expire.",
                error: true,
                success: false
            })
        }
        if (user.forgot_password_otp !== otp) {
            return response.status(400).json({
                message: "Invalid otp",
                error: true,
                success: false
            })
        }

        const updateUser = await UserModel.findByIdAndUpdate(user?._id,{
            forgot_password_otp : "",
            forgot_password_expiry : "",
        })

        return response.json({
            message: "Otp verify",
            error: false,
            success: true
        })

    } catch (error) {
        return response.status(400).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }

}

export async function resetPassword(request, response) {
    try {
        const { email, newPassword, confirmPassword } = request.body

        if (!email || !newPassword || !confirmPassword) {
            return response.status(400).json({
                message: "Provide valid email and Password",
                error: true,
                success: false
            })
        }

        const user = await UserModel.findOne({ email })
        if (!user) {
            return response.status(400).json({
                message: "email is not avaliable",
                error: true,
                success: false
            })
        }

        if (newPassword !== confirmPassword) {
            return response.status(400).json({
                message: "newPassword and confirmPassword are different",
                error: true,
                success: false
            })
        }

        const salt = await bcryptjs.genSalt(10)
        const hashPassword = await bcryptjs.hash(newPassword, salt)

        const update = await UserModel.findByIdAndUpdate(user._id, {
            password: hashPassword
        })

        return response.json({
            message: "Password update successfully.",
            error: false,
            success: true
        })


    } catch (error) {
        return response.status(400).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }
}

export async function refreshToken(request,response) {
    try {
        const refreshToken = request.cookies.refreshToken || request?.headers?.authorization?.split(" ")[1]  /// [ Bearer token]

        if(!refreshToken){
            return response.status(401).json({
                message : "Invalid token",
                error  : true,
                success : false
            })
        }

        const verifyToken = await jwt.verify(refreshToken,process.env.SECRET_KEY_REFRESH_TOKEN)

        if(!verifyToken){
            return response.status(401).json({
                message : "token is expired",
                error : true,
                success : false
            })
        }

        const userId = verifyToken?._id

        const newAccessToken = await generatedAccessToken(userId)

        const cookiesOption = {
            httpOnly : true,
            secure : true,
            sameSite : "None"
        }

        response.cookie('accessToken',newAccessToken,cookiesOption)

        return response.json({
            message : "New Access token generated",
            error : false,
            success : true,
            data : {
                accessToken : newAccessToken
            }
        })


    } catch (error) {
        return response.status(500).json({
            message : error.message || error,
            error : true,
            success : false
        })
    }
}

export async function userDetails(request, response) {
    try{
        const userId = request.userId
        // console.log("userId",userId);
        const user = await UserModel.findById(userId).select('-password -refresh_token')

        return response.json({
            message : 'user details',
            data : user,
            error : false,
            success : true
        })
    }catch(error){
        return response.status(500).json({
            message: "Something is wrong",
            error: true,
            success: false
        })
    }
}

export async function googleController(request, response){
    try{
        const {code} = request.body;
        if (!code) {
            return response.status(400).json({
                message: "Google authorization code is required",
                success: false,
                error: true
            });
        }

        const googleRes = await oauth2client.getToken(code);
        if (!googleRes.tokens.access_token) {
            return response.status(401).json({
                message: "Unable to obtain Google access token",
                success: false,
                error: true
            });
        }
        oauth2client.setCredentials(googleRes.tokens);
        console.log("GoogleRes:- ", googleRes);

        const userRes = await axios.get(
            "https://www.googleapis.com/oauth2/v2/userinfo",
            {
                headers: {
                    Authorization: `Bearer ${googleRes.tokens.access_token}`
                }
            }
        )

        // const { email, name, picture } = userRes.data;

        // console.log("response:- ",userRes.data);
        const email = userRes.data.email.toLowerCase().trim();
        const name = userRes.data.name;
        const picture = userRes.data.picture;

        if(!email || !name){
            return response.status(401).json({
                message: "Google email is not verified",
                success: false,
                error: true
            });
        }

        console.log("Google profile:", {email,name});

        let userProfile = await UserModel.findOne({email});

        console.log("userProfile0:- ", userProfile);
        
        if(!userProfile){
            console.log("userProfile1:- ", userProfile);
            const payload = {
                name: userRes.data.name,
                email,
                avatar: userRes.data.picture,
                verify_email: true,
                authProvider: "google"
            }
            console.log("Payload:- ", payload);
            
            userProfile = await UserModel.create(payload);
            console.log("userProfile2:- ", userProfile);
        }
        console.log("userProfile3:- ", userProfile);
        // const {_id} = userProfile;
        
        const accessToken = await generatedAccessToken(userProfile._id,);
        const refreshToken = await generatedRefreshToken(userProfile._id,);
        
        console.log("userProfile4:- ", userProfile);
        const cookiesOption = {
            httpOnly: true,
            secure: true,
            sameSite: "None"
        }
        console.log("userProfile5:- ", userProfile);
        
        response.cookie('accessToken',accessToken,cookiesOption);
        response.cookie('refreshToken',refreshToken,cookiesOption);
        
        console.log("userProfile6:- ", userProfile);
        return response.status(200).json({
            message: "Google profile fetched successfully",
            data: {
                email,
                name,
                avatar: picture,
                accessToken,
                refreshToken
            },
            success: true,
            error: false
        });

    }catch(error){
        console.error(
            "Google authentication error:",
            error.response?.data || error.message
        );
        return response.status(500).json({
            message: error,
            error: true,
            success: false
        })
    }
}