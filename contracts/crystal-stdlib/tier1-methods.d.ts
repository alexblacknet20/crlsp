/**
 * Tier 1 Standard Library Method Signatures for Crystal Language Server
 * Essential method signatures for commonly used types
 */
export interface MethodSignature {
    name: string;
    signature: string;
    parameters: Parameter[];
    returnType: string;
    description: string;
    category: 'creation' | 'access' | 'modification' | 'query' | 'utility' | 'conversion';
    isClassMethod: boolean;
    examples?: string[];
}
export interface Parameter {
    name: string;
    type: string;
    optional: boolean;
    defaultValue?: string;
    description: string;
}
export declare const TIER1_METHODS: Record<string, MethodSignature[]>;
export declare function getTier1Methods(typeName: string): MethodSignature[];
export declare function getTier1Method(typeName: string, methodName: string): MethodSignature | undefined;
export declare function getTier1MethodsByCategory(typeName: string, category: MethodSignature['category']): MethodSignature[];
export declare function getAllTier1MethodNames(): string[];
//# sourceMappingURL=tier1-methods.d.ts.map