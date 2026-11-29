import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  ForbiddenException,
} from "@nestjs/common";
import { PlaceBetDto } from "./dto/place-bet.dto.js";
import { GameControlDto } from "./dto/game-control.dto.js";
import { GameService } from "./game.service.js";
import { UserService } from "../user/user.service.js";
import { JwtAuthGuard } from "../auth/jwt.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { Roles } from "../auth/roles.decorator.js";
import { UserRole } from "../user/roles/user.role.js";

@Controller("api/game")
export class GameController {
  constructor(
    private readonly gameService: GameService,
    private readonly userService: UserService,
  ) {}

  @Get("state")
  @UseGuards(JwtAuthGuard)
  async getGameState(
    @Req() req: any,
    @Query("userId") queryUserId?: string,
    @Query("sessionId") sessionId?: string,
  ) {
    const user = req.user;
    // For regular users, force userId to be the verified authenticated user's ID
    const effectiveUserId =
      user.role === UserRole.ADMIN ? (queryUserId || user.sub) : user.sub;

    const state = await this.gameService.getGameState(effectiveUserId);
    let sessionValid = true;
    if (effectiveUserId) {
      sessionValid = await this.userService.validateAndUpdateSession(effectiveUserId, sessionId);
    }
    return { success: true, sessionValid, data: state };
  }

  @Post("control")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async updateGameControl(@Body() controlDto: GameControlDto) {
    const result = await this.gameService.updateGameControl(controlDto);
    return { success: true, ...result };
  }

  @Post("bets")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.USER, UserRole.ADMIN)
  async placeBet(@Req() req: any, @Body() placeBetDto: PlaceBetDto) {
    const user = req.user;
    // Security check: Players can only place bets using their own authenticated userId
    const targetUserId =
      user.role === UserRole.ADMIN ? (placeBetDto.userId || user.sub) : user.sub;

    const response = await this.gameService.placeBet(
      targetUserId,
      Number(placeBetDto.selectedNumber),
      Number(placeBetDto.amount),
    );

    return { success: true, ...response };
  }

  @Get("bets/user/:userId")
  @UseGuards(JwtAuthGuard)
  async getUserBets(@Req() req: any, @Param("userId") targetUserId: string) {
    const user = req.user;
    if (user.role !== UserRole.ADMIN && user.sub !== targetUserId) {
      throw new ForbiddenException("You cannot view bets of other users");
    }
    const bets = await this.gameService.getUserBets(targetUserId);
    return { success: true, data: bets };
  }

  @Get("bets")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getAllBets() {
    const bets = await this.gameService.getAllBets();
    return { success: true, data: bets };
  }

  @Get("history")
  @UseGuards(JwtAuthGuard)
  async getHistory(@Query("limit") limit?: string) {
    const history = await this.gameService.getRecentRounds(Number(limit) || 20);
    return { success: true, data: history };
  }

  @Get("house-stats")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getHouseStats(@Query("period") period?: "24h" | "7d" | "30d" | "all") {
    const stats = await this.gameService.getHouseStats(period || "24h");
    return { success: true, data: stats };
  }
}
