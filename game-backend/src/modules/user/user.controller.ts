import { UserRole } from "./roles/user.role.js";
import { UserService } from "./user.service.js";
import {
    Controller,
    Post,
    Patch,
    Body,
    Logger,
    HttpCode,
    HttpStatus,
    BadRequestException,
    ConflictException,
    Get,
    Param,
    Req,
    UseGuards,
    ForbiddenException,
} from "@nestjs/common";
import { CreateUserDto, LoginUserDto } from "./dto/create-user.dto.js";
import { JwtAuthGuard } from "../auth/jwt.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { Roles } from "../auth/roles.decorator.js";

@Controller("api/users")
export class UserController {
    private readonly logger = new Logger(UserController.name);

    constructor(private readonly userService: UserService) {}

    @Post()
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    @HttpCode(HttpStatus.CREATED)
    async createUser(@Body() createUserDto: CreateUserDto) {
        try {
            if (!createUserDto.name || !createUserDto.mobile || !createUserDto.password) {
                throw new BadRequestException("Name, mobile, and password are required");
            }

            createUserDto.role = createUserDto.role || UserRole.USER;

            const user = await this.userService.createUser(createUserDto);
            this.logger.log(`User created with mobile: ${createUserDto.mobile}`);

            return {
                message: "User created successfully",
                success: true,
                data: {
                    id: user.id,
                    name: user.name,
                    mobile: user.mobile,
                    email: user.email,
                    role: user.role,
                    walletBalance: user.walletBalance,
                    createdAt: user.createdAt,
                },
            };
        } catch (error) {
            if (error instanceof ConflictException || error instanceof BadRequestException) {
                throw error;
            }
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.logger.error(`Failed to create user: ${errorMessage}`);
            throw new BadRequestException("Failed to create user: " + errorMessage);
        }
    }

    @Post("login")
    @HttpCode(HttpStatus.OK)
    async login(@Body() loginUserDto: LoginUserDto) {
        const user = await this.userService.login(loginUserDto);

        return {
            message: "Login successful",
            success: true,
            data: user,
        };
    }

    @Get()
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    async getAllUsers() {
        const users = await this.userService.getAllUsers();
        return {
            success: true,
            data: users.map((user) => {
                const now = Date.now();
                const lastActiveTime = user.lastActiveAt ? new Date(user.lastActiveAt).getTime() : 0;
                const isSessionActive = !!(
                    user.activeSessionId &&
                    user.lastActiveAt &&
                    now - lastActiveTime < 60 * 1000
                );

                return {
                    id: user.id,
                    name: user.name,
                    mobile: user.mobile,
                    email: user.email,
                    role: user.role,
                    walletBalance: user.walletBalance,
                    isActive: user.isActive,
                    activeSessionId: user.activeSessionId,
                    lastActiveAt: user.lastActiveAt,
                    activeDeviceId: user.activeDeviceId,
                    isSessionActive,
                    createdAt: user.createdAt,
                };
            }),
        };
    }

    @Get("demo-stats")
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    async getDemoStats() {
        const stats = await this.userService.getDemoStats();
        return {
            success: true,
            data: stats,
        };
    }

    @Get(":id/wallet")
    @UseGuards(JwtAuthGuard)
    async getWallet(@Req() req: any, @Param("id") userId: string) {
        const currentUser = req.user;
        if (currentUser.role !== UserRole.ADMIN && currentUser.sub !== userId) {
            throw new ForbiddenException("You cannot view wallet details of other users");
        }
        const wallet = await this.userService.getUserWallet(userId);
        return {
            success: true,
            data: wallet,
        };
    }

    @Patch(":id/status")
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    async updateUserStatus(
        @Param("id") userId: string,
        @Body() body: { isActive?: boolean },
    ) {
        const updatedUser = await this.userService.updateUserStatus(userId, body.isActive);
        return {
            message: `User marked as ${updatedUser.isActive ? "active" : "inactive"}`,
            success: true,
            data: {
                id: updatedUser.id,
                name: updatedUser.name,
                isActive: updatedUser.isActive,
            },
        };
    }

    @Patch(":id/password")
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    async resetUserPassword(
        @Param("id") userId: string,
        @Body() body: { password?: string },
    ) {
        if (!body.password || typeof body.password !== "string" || body.password.trim().length < 6) {
            throw new BadRequestException("Password must be at least 6 characters long");
        }
        await this.userService.resetUserPassword(userId, body.password.trim());
        return {
            message: "Password updated successfully",
            success: true,
        };
    }

    @Post(":id/unlock-session")
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    async unlockSession(@Param("id") userId: string) {
        await this.userService.clearActiveSession(userId);
        return {
            message: "Player device session unlocked successfully",
            success: true,
        };
    }
}