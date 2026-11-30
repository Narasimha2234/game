import { RoomService } from './room.service.js';

describe('RoomService', () => {
  let service: RoomService;

  beforeEach(() => {
    service = new RoomService();
  });

  afterEach(() => {
    service.onModuleDestroy();
  });

  it('creates a room, joins a player, and masks opponent bet amounts', () => {
    const { playerId: hostId, snapshot: hostSnap } = service.createRoom(
      {
        hostName: 'Raju',
        roomName: 'Mela Table',
        maxPlayers: 10,
        startingCoins: 1000,
        hostStartingBankroll: 50000,
      },
      'sock_host',
    );

    expect(hostSnap.config.roomCode).toMatch(/^GD-[A-Z0-9]{4}$/);
    expect(hostSnap.status).toBe('LOBBY');
    expect(hostSnap.myIsHost).toBe(true);

    const { playerId: p1Id, snapshot: p1Snap } = service.joinRoom(
      {
        roomCode: hostSnap.config.roomCode,
        playerName: 'Ananya',
      },
      'sock_p1',
    );

    expect(p1Snap.myIsHost).toBe(false);
    expect(p1Snap.participants).toHaveLength(2);

    const room = service.startGame(hostSnap.config.roomCode, hostId);
    expect(room.status).toBe('IN_GAME');
    expect(room.phase).toBe('SHAKING');
    // Dice are rolled and locked on server, but hidden in snapshot during SHAKING
    expect(service.buildSnapshotForPlayer(room, p1Id).diceResults).toEqual([]);

    // Advance from SHAKING to BETTING_OPEN
    room.timeLeft = 1;
    (service as any).tickRoom(room);
    expect(room.phase).toBe('BETTING_OPEN');
    expect(service.buildSnapshotForPlayer(room, p1Id).diceResults).toEqual([]);

    // Host cannot bet
    expect(() =>
      service.placeBet(hostSnap.config.roomCode, hostId, 1, 100),
    ).toThrow(/Host/);

    // Player 1 bets ₹100 on face 3
    service.placeBet(hostSnap.config.roomCode, p1Id, 3, 100);

    const hostView = service.buildSnapshotForPlayer(room, hostId);
    const p1View = service.buildSnapshotForPlayer(room, p1Id);

    // P1 sees their own bet and wallet deducted
    expect(p1View.myBets).toHaveLength(1);
    expect(p1View.myBets[0].amount).toBe(100);
    expect(p1View.maskedFaceBets[3].otherBettorsCount).toBe(0);
    expect(
      p1View.participants.find((p) => p.id === p1Id)?.roomWallet,
    ).toBe(900);

    // Host sees ONLY visual dot count/color on face 3, never the ₹100 amount
    expect(hostView.myBets).toHaveLength(0);
    expect(hostView.maskedFaceBets[3].otherBettorsCount).toBe(1);
    expect(hostView.maskedFaceBets[3].otherBettorColors).toHaveLength(1);
  });

  it('settles winning and losing bets against Host bankroll', () => {
    const { playerId: hostId, snapshot: hostSnap } = service.createRoom(
      {
        hostName: 'Host',
        roomName: 'Test',
        maxPlayers: 10,
        startingCoins: 1000,
        hostStartingBankroll: 10000,
      },
      'sock_host',
    );
    const { playerId: p1Id } = service.joinRoom(
      { roomCode: hostSnap.config.roomCode, playerName: 'P1' },
      'sock_p1',
    );

    const room = service.startGame(hostSnap.config.roomCode, hostId);
    // Advance SHAKING -> BETTING_OPEN
    room.timeLeft = 1;
    (service as any).tickRoom(room);

    // P1 bets ₹100 on face 6 (will win) and ₹50 on face 1 (will lose)
    service.placeBet(hostSnap.config.roomCode, p1Id, 6, 100);
    service.placeBet(hostSnap.config.roomCode, p1Id, 1, 50);

    // Force deterministic dice: three 6s and no 1s (pre-rolled before betting!)
    room.diceResults = [6, 6, 6, 2, 3, 4];
    // Hidden while BETTING_OPEN
    expect(service.buildSnapshotForPlayer(room, p1Id).diceResults).toEqual([]);

    room.timeLeft = 1;
    // Trigger private tickRoom to transition BETTING_OPEN -> SETTLED
    (service as any).tickRoom(room);

    expect(room.phase).toBe('SETTLED');
    const p1View = service.buildSnapshotForPlayer(room, p1Id);
    expect(p1View.diceResults).toEqual([6, 6, 6, 2, 3, 4]);
    const hostView = service.buildSnapshotForPlayer(room, hostId);

    // Face 6 matched 3 times => payout = 100 * (3 + 1) = 400 (profit +300)
    // Face 1 matched 0 times => lost 50
    // P1 wallet: 1000 - 100 - 50 + 400 = 1250
    expect(
      p1View.participants.find((p) => p.id === p1Id)?.roomWallet,
    ).toBe(1250);
    expect(p1View.lastRoundResult?.myTotalBet).toBe(150);
    expect(p1View.lastRoundResult?.myTotalWon).toBe(400);

    // Host wallet: 10000 - 300 + 50 = 9750
    expect(
      hostView.participants.find((p) => p.id === hostId)?.roomWallet,
    ).toBe(9750);

    const endedRoom = service.endRoom(hostSnap.config.roomCode, hostId);
    expect(endedRoom.status).toBe('ENDED');
    const finalHostSnap = service.buildSnapshotForPlayer(endedRoom, hostId);
    expect(finalHostSnap.summaryReport?.endedByHost).toBe(true);
    expect(finalHostSnap.summaryReport?.roundsPlayed).toBe(1);
  });

  it('reconnects an existing participant when rejoining with the same deviceId', () => {
    const { snapshot: hostSnap } = service.createRoom(
      {
        hostName: 'Host',
        roomName: 'Reconnect Table',
        maxPlayers: 10,
        startingCoins: 1000,
        hostStartingBankroll: 20000,
        deviceId: 'dev_host_1',
      },
      'sock_host_1',
    );

    const firstJoin = service.joinRoom(
      {
        roomCode: hostSnap.config.roomCode,
        playerName: 'Raju',
        deviceId: 'dev_player_1',
      },
      'sock_p1_a',
    );

    // Simulate socket disconnect & rejoin from same deviceId
    service.handleSocketDisconnect('sock_p1_a');
    const secondJoin = service.joinRoom(
      {
        roomCode: hostSnap.config.roomCode,
        playerName: 'Raju',
        deviceId: 'dev_player_1',
      },
      'sock_p1_b',
    );

    expect(secondJoin.playerId).toBe(firstJoin.playerId);
    expect(secondJoin.snapshot.participants).toHaveLength(2);
  });
});
