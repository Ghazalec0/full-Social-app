import { BadRequestException, compare, ConflictException, encrypt, generateOTP, hash, NotFoundException, UnAuthorizedException } from "../../common";
import { IMailProvider } from "../../common/email/email.interface";
import { nodemailerProvider } from "../../common/email/nodemailer/init";
import { ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET } from "../../config";
import { deleteFromCache, getFromCache, setIntoCache } from "../../DB/Models/redis.service";
import { userRepo, UserRepository } from "../../DB/Models/user/user.repository";
import { LoginDTO, ResetPasswordDTO, SendOTPDTO, SignupDTO, VerifyAccountDTO } from "./auth.dto";
import jwt from "jsonwebtoken";

const OTP_TTL = 3 * 60;

class AuthService {
    constructor(private userRepository: UserRepository, private mailProvider: IMailProvider) {
    }

    async signup(signupDTO: SignupDTO) {
        const { email } = signupDTO;

        // Check if user already exists in database
        const userExist = await this.userRepository.getOne({ email });

        if (userExist) {
            throw new ConflictException("user already exists");
        }

        // Hash password
        signupDTO.password = await hash(signupDTO.password);

        // Encrypt phone number
        if (signupDTO.phoneNumber) {
            signupDTO.phoneNumber = encrypt(signupDTO.phoneNumber);
        }

        // Store user data in Redis for 3 days (DO NOT create user in database yet)
        await setIntoCache(email, JSON.stringify(signupDTO), 3 * 24 * 60 * 60);

        // Generate + store + send OTP
        await this.issueOTP(email, "confirm email");
    }

    private async issueOTP(email: string, subject: string) {
        const otp = generateOTP();
        await setIntoCache(`${email}:otp`, otp, OTP_TTL);
        await deleteFromCache(`${email}:otpTries`);
        await this.mailProvider.send(email, subject, `<p>your otp is ${otp}</p>`);
    }

    // 5 محاولات بس لكل كود
    private async checkOTP(email: string, value: string) {
        const otp = await getFromCache(`${email}:otp`);
        if (!otp) throw new BadRequestException("expired otp");
        const tries = Number(await getFromCache(`${email}:otpTries`)) + 1;
        if (tries > 5) throw new BadRequestException("too many wrong attempts, request a new code");
        if (otp !== String(value)) {
            await setIntoCache(`${email}:otpTries`, tries, OTP_TTL);
            throw new BadRequestException("invalid otp");
        }
    }

    async verifyAccount(verifyAccountDTO: VerifyAccountDTO) {
        // get user data from cache >> null >> fail
        const userData = await getFromCache(verifyAccountDTO.email);
        if (!userData) throw new NotFoundException("user not found");
        await this.checkOTP(verifyAccountDTO.email, verifyAccountDTO.otp);
        // convert to real user
        await this.userRepository.create(JSON.parse(userData));
        // delete otp
        await deleteFromCache(`${verifyAccountDTO.email}:otp`);
        await deleteFromCache(`${verifyAccountDTO.email}`);
    }

    //  ---- ForgetPassword --------
    async sendOTP(sendOtpDTO: SendOTPDTO) {
        // check email existence into DB
        const userExistIntoDB = await this.userRepository.getOne({
            email: sendOtpDTO.email,
        });

        // check email existence into cache
        const userExistIntoCache = await getFromCache(sendOtpDTO.email);
        if (!userExistIntoCache && !userExistIntoDB) {
            throw new NotFoundException("user not found, please signup");
        }

        await this.issueOTP(sendOtpDTO.email, "your verification code");
    }

    async resetPassword(resetPasswordDTO: ResetPasswordDTO) {
        const userExist = await this.userRepository.getOne({
            email: resetPasswordDTO.email,
        });
        if (!userExist) {
            throw new NotFoundException("user not found");
        }
        await this.checkOTP(resetPasswordDTO.email, resetPasswordDTO.otp);
        // hash password
        resetPasswordDTO.newPassword = await hash(resetPasswordDTO.newPassword);
        // update password
        await this.userRepository.updateOne(
            { email: resetPasswordDTO.email },
            { password: resetPasswordDTO.newPassword },
        );
        await deleteFromCache(`${resetPasswordDTO.email}:otp`);
    }

    // ---- Login --------
    async login(loginDTO: LoginDTO) {
        const user = await this.userRepository.getOne({ email: loginDTO.email });
        const isMatch = user?.password && (await compare(loginDTO.password, user.password));
        if (!user || !isMatch) throw new BadRequestException("invalid email or password");
        return this.tokens(user._id.toString(), user.email);
    }

    async refresh(refreshToken: string) {
        let payload: { sub: string; email: string };
        try {
            payload = jwt.verify(refreshToken, REFRESH_TOKEN_SECRET) as typeof payload;
        } catch {
            throw new UnAuthorizedException("session expired, login again");
        }
        const user = await this.userRepository.getOne({ _id: payload.sub });
        if (!user) throw new UnAuthorizedException("user not found");
        return this.tokens(payload.sub, user.email);
    }

    private tokens(sub: string, email: string) {
        return {
            accessToken: jwt.sign({ sub, email }, ACCESS_TOKEN_SECRET, { expiresIn: "1d" }),
            refreshToken: jwt.sign({ sub, email }, REFRESH_TOKEN_SECRET, { expiresIn: "7d" }),
        };
    }
}

export default new AuthService(userRepo, nodemailerProvider);
