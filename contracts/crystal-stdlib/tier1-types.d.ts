/**
 * Tier 1 Standard Library Types for Crystal Language Server
 * Essential types that every Crystal developer commonly uses
 */
import { StdlibType } from '../../src/core/stdlib/stdlib-db';
export declare const TIER1_TYPES: StdlibType[];
export declare function getTier1TypeNames(): string[];
export declare function getTier1Type(name: string): StdlibType | undefined;
export declare function isTier1Type(name: string): boolean;
export declare function getTier1Methods(typeName: string): any[];
export declare function getTier1Method(typeName: string, methodName: string): any | undefined;
//# sourceMappingURL=tier1-types.d.ts.map