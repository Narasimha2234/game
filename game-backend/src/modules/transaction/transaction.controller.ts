import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Post,
    Query,
    Req,
    UseGuards,
    ForbiddenException,
} from "@nestjs/common";
import { WalletActionDto } from "../user/dto/create-user.dto.js";
import { TransactionService } from "./transaction.service.js";
import { JwtAuthGuard } from "../auth/jwt.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { Roles } from "../auth/roles.decorator.js";
import { UserRole } from "../user/roles/user.role.js";

@Controller("api/transactions")
export class TransactionController {
    constructor(private readonly transactionService: TransactionService) {}

    @Post("deposit")
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    @HttpCode(HttpStatus.OK)
    async depositCoins(@Body() walletActionDto: WalletActionDto) {
        const response = await this.transactionService.depositCoins(
            walletActionDto.userId,
            Number(walletActionDto.amount),
            walletActionDto.note,
            Boolean(walletActionDto.isHidden),
        );

        return response;
    }

    @Post("withdraw")
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    @HttpCode(HttpStatus.OK)
    async withdrawCoins(@Body() walletActionDto: WalletActionDto) {
        const response = await this.transactionService.withdrawCoins(
            walletActionDto.userId,
            Number(walletActionDto.amount),
            walletActionDto.note,
            Boolean(walletActionDto.isHidden),
        );

        return response;
    }

    @Post("game-play")
    @UseGuards(JwtAuthGuard)
    @HttpCode(HttpStatus.OK)
    async deductForGamePlay(@Req() req: any, @Body() walletActionDto: WalletActionDto) {
        const user = req.user;
        const targetUserId =
            user.role === UserRole.ADMIN ? (walletActionDto.userId || user.sub) : user.sub;

        const response = await this.transactionService.deductForGamePlay(
            targetUserId,
            Number(walletActionDto.amount),
            walletActionDto.note,
        );

        return response;
    }

    @Get("user/:userId")
    @UseGuards(JwtAuthGuard)
    async getTransactionsForUser(
        @Req() req: any,
        @Param("userId") targetUserId: string,
        @Query("includeHidden") includeHidden?: string,
    ) {
        const user = req.user;
        if (user.role !== UserRole.ADMIN && user.sub !== targetUserId) {
            throw new ForbiddenException("You cannot view transaction history of other users");
        }

        const transactions = await this.transactionService.getUserTransactions(
            targetUserId,
            includeHidden === "true",
        );
        return {
            success: true,
            data: transactions,
        };
    }

    @Get()
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    async getAllTransactions() {
        const transactions = await this.transactionService.getAllTransactions();
        return {
            success: true,
            data: transactions,
        };
    }
}
