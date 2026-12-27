import { Color, FENChar } from "src/app/chess-logic/models";

export type StockfishQueryParams = {
    fen: string;
    depth: number;
    multipv?: number;
    randomSeed?: number;
}

export type ChessMove = {
    prevX: number;
    prevY: number;
    newX: number;
    newY: number;
    promotedPiece: FENChar | null;
}

export type StockfishResponse = {
    success: boolean;
    evaluation: number | null;
    mate: number | null;
    bestmove: string;
    continuation: string;
    depth: number;
    time: number;
    nodes: number;
    score: string;
    pv?: string[]; 
}

export type ComputerConfiguration = {
    color: Color;
    level: number;
    creativityFactor?: number;
    simulatePlayer?: string;
    playerStyleAnalysis?: any;
}

export const stockfishLevels: Readonly<Record<number, number>> = {
    1: 7,
    2: 8,
    3: 10,
    4: 13,
    5: 15
}