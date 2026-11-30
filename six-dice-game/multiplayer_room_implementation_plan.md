Implementation Plan: Goodgudi Room Multiplayer Mode (Local-First → Online Backend)

This plan adds Room Mode alongside the existing Solo Mode on the Home screen. Following a backend-agnostic transport architecture, Phase 1 delivers the complete mobile app UI, room economy, host/player flows, and visual-only opponent betting locally (using a simulated multiplayer engine) so every interaction can be tested end-to-end on device before Phase 2 plugs in the real-time WebSocket/REST backend.

1. Architecture: Transport-Agnostic Multiplayer (IRoomService)

To ensure zero UI rewrites when moving from Phase 1 (local) to Phase 2 (online backend), all room state and actions flow through a single interface:

text
UI Screens (RoomSetup, RoomLobby, RoomGame, RoomSummary)
        │
        ▼
  useRoomStore (Zustand)
        │
        ▼
  IRoomService (Interface)
   ├── Phase 1: LocalSimulatedRoomService (runs on-device with bot players)
   └── Phase 2: OnlineSocketRoomService     (REST + WebSocket to game server)
Core Data Models (src/room/types.ts)
RoomConfig: roomId, roomCode (e.g., GD-4829), roomName, maxPlayers (10 | 20 | null for Unlimited), startingCoins (100 | 500 | 1000 | custom), hostStartingBankroll.
RoomParticipant: id, name, isHost, isBot, roomWallet, totalWon, totalLost, status ('joined' | 'left').
MaskedFaceBetSummary: { faceNumber: 1..6, otherBettorsCount: number, recentBettorColors: string[] } — never includes other players' bet amounts.
MyRoomBet: { id, roundNumber, selectedNumber, amount, matchingCount?, payout?, status }.
RoomSummaryReport: roomName, roomCode, hostName, roundsPlayed, myTotalWon, myTotalLost, myFinalWallet, hostFinalWallet, standings[].
2. Home Screen Entry: SOLO vs ROOM

Update HomeScreen.tsx bottom action area:

Replace the single PLAY NOW button with two sleek 3D Mela Carnival mode buttons side by side (or stacked):
🎲 SOLO — Launches the existing offline GameScreen.tsx (completely unchanged).
🎪 ROOM — Navigates to the new RoomEntryScreen (Create Room / Join Room).
3. Phase 1 Screens & User Flows
A. RoomEntryScreen (Create or Join)
Join Room Card: 6-character Room Code input (GD-XXXX), optional player display name (defaults to playerStore.player.name), and JOIN ROOM button.
Phase 1 testing helper: Includes a "Quick Test Join (Simulated Host)" option so you can test the Player perspective locally without a backend!
Create Room Card (Host Setup):
Room Name input (default: "{PlayerName}'s Table").
Max Players selector pills: 0–10, 10–20, ∞ Unlimited.
Entry / Room Coins per Player selector: 100, 500, 1,000, or custom (isolated from the app's main Solo wallet).
Host Bankroll selector (e.g., 10,000, 25,000, 50,000 — with a solvency indicator showing how many players/rounds it comfortably covers).
CREATE ROOM 3D CTA → creates room, generates GD-XXXX code, and enters RoomLobbyScreen.
B. RoomLobbyScreen (Waiting Room & Code Sharing)
Room Code Banner: Large copyable/shareable code (GD-4829) using React Native Share.share(...) + copy feedback.
Room Settings Summary: Shows Room Name, Max Players (4 / 10 or 4 / ∞), and Starting Room Coins (₹500).
Live Player Roster: Displays Host badge (👑) + joined players and their Room Wallets.
Phase 1 simulation: Automatically simulates 3–5 festival players joining over 2–4 seconds so you can test a lively room immediately.
Host Controls vs Player View:
Host sees START GAME (and End Room).
Player sees "Waiting for Host to start…" (and Leave Room).
C. RoomGameScreen (Multiplayer Table & Masked Betting)

Reuses our 3D DiceGrid, Mela Carnival wood/felt table, and coin flight animations, with multiplayer-specific additions:

Isolated Room Wallet HUD:
Shows your Room Wallet (never touches your Solo app wallet).
If you are the Host, shows Host Bankroll + live round net P&L; Host watches and manages the room (or can also view live bets).
Host-Settled Economy (src/room/roomSettlement.ts):
Each round, all players (including simulated players in Phase 1) can bet on 1 or more faces or skip the round.
Rule: matchingCount >= 2 wins stake * (matchingCount + 1) (stake + matchingCount × stake profit).
Settlement:
Losing players' stakes are credited to the Host Wallet.
Winning players' payouts are debited from the Host Wallet and credited to their respective Room Wallets.
Host Solvency Guard: Warns the Host if Host Bankroll drops low and prevents negative/broken payouts.
Privacy-Preserving Visual Opponent Bets:
Each of the 6 symbol tiles displays:
Your own stacked 3D coins (showing your exact denominations/amount, visible only to you).
Other players' visual bet indicators (e.g. a small animated cluster of neutral/colored mini-chips + "3 players" dot badge) when other players bet on that face — zero rupee amounts shown for other players.
Animated mini-chips fly onto tiles in real time as other players place bets during BETTING_OPEN.
Exit / End Room Controls:
Player can tap Exit at any time → transitions to RoomSummaryScreen with their room overview.
Host can tap End Room at any time (with confirmation) → closes the room for all participants and opens RoomSummaryScreen.
D. RoomSummaryScreen (Exit / End-of-Room Overview)

Displayed when a player exits or when the Host ends the room:

Header: Room Name, Room Code, Host Name, and Rounds Played.
Your Room Performance Card:
Total Won (+₹...)
Total Lost (-₹...)
Final Room Wallet at Exit (₹...)
Final Standings List (ranked by Room Wallet balance, highlighting Host & You).
BACK TO HOME 3D CTA.
4. Phase 2 Readiness: Online Multiplayer Backend Contract

When Phase 1's mobile flow is verified, we will build a Node.js + WebSocket (Socket.IO / ws) + Redis/PostgreSQL backend implementing the exact same IRoomService contract:

Event / Endpoint	Direction	Payload & Server Authority
POST /rooms	Client → Server	{ hostName, roomName, maxPlayers, startingCoins, hostBankroll } → returns { roomCode, roomToken }
POST /rooms/:code/join	Client → Server	{ playerName } → validates capacity (maxPlayers), initializes isolated roomWallet = startingCoins
room:start	Host → Server	Validates caller is Host; transitions room to BETTING_OPEN and starts server-authoritative round timer
room:place_bet	Player → Server	Validates BETTING_OPEN & roomWallet >= amount; deducts wallet atomically
room:bet_placed	Server → All	Broadcasts { playerId, playerName, faceNumber } (omits amount so clients only see visual bet activity)
room:round_roll	Server → All	Broadcasts server-generated diceResults[6] simultaneously
room:round_settled	Server → All	Settles all bets against Host Wallet; sends each player their private payout + updated balances
room:player_exit	Player → Server	Marks player 'left', returns their private RoomSummaryReport
room:end	Host → Server	Ends room for all connected clients and broadcasts final RoomSummaryReport
5. Phase 1 Implementation Steps (Mobile App First)
Create src/room/types.ts and src/room/IRoomService.ts.
Implement src/room/LocalSimulatedRoomService.ts (room code generator, bot joiners, round state machine, Host-settled payout math, masked opponent bet events, and exit/end summary generator).
Create src/store/roomStore.ts (Zustand store binding IRoomService to React screens).
Build src/screens/RoomEntryScreen.tsx, src/screens/RoomLobbyScreen.tsx, src/screens/RoomGameScreen.tsx, and src/screens/RoomSummaryScreen.tsx in the Mela Carnival theme.
Update HomeScreen.tsx (SOLO & ROOM buttons) and App.tsx (smooth transitions for all room screens).
Verify npx tsc --noEmit and test both Host and Player room flows end-to-end on device.