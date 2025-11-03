"use strict";
/**
 * Tier 1 Standard Library Method Signatures for Crystal Language Server
 * Essential method signatures for commonly used types
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TIER1_METHODS = void 0;
exports.getTier1Methods = getTier1Methods;
exports.getTier1Method = getTier1Method;
exports.getTier1MethodsByCategory = getTier1MethodsByCategory;
exports.getAllTier1MethodNames = getAllTier1MethodNames;
exports.TIER1_METHODS = {
    // String methods
    'String': [
        {
            name: 'new',
            signature: 'new(capacity = 64)',
            parameters: [
                { name: 'capacity', type: 'Int32', optional: true, defaultValue: '64', description: 'Initial capacity of the string buffer' }
            ],
            returnType: 'String',
            description: 'Creates a new empty string with the specified initial capacity.',
            category: 'creation',
            isClassMethod: true,
            examples: ['String.new(100)', 'String.new']
        },
        {
            name: 'size',
            signature: 'size',
            parameters: [],
            returnType: 'Int32',
            description: 'Returns the number of Unicode characters in the string.',
            category: 'query',
            isClassMethod: false,
            examples: ['"hello".size # => 5']
        },
        {
            name: 'empty?',
            signature: 'empty?',
            parameters: [],
            returnType: 'Bool',
            description: 'Returns true if the string is empty.',
            category: 'query',
            isClassMethod: false,
            examples: ['"".empty? # => true', '"hello".empty? # => false']
        },
        {
            name: '[]',
            signature: '[](index)',
            parameters: [
                { name: 'index', type: 'Int32', optional: false, description: 'Character index' }
            ],
            returnType: 'Char',
            description: 'Returns the character at the given index.',
            category: 'access',
            isClassMethod: false,
            examples: ['"hello"[0] # => \'h\'', '"hello"[1] # => \'e\'']
        },
        {
            name: '[]?',
            signature: '[]?(index)',
            parameters: [
                { name: 'index', type: 'Int32', optional: false, description: 'Character index' }
            ],
            returnType: 'Char?',
            description: 'Returns the character at the given index, or nil if out of bounds.',
            category: 'access',
            isClassMethod: false,
            examples: ['"hello"[10]? # => nil']
        },
        {
            name: 'upcase',
            signature: 'upcase',
            parameters: [],
            returnType: 'String',
            description: 'Returns a new string with all characters converted to uppercase.',
            category: 'utility',
            isClassMethod: false,
            examples: ['"hello".upcase # => "HELLO"']
        },
        {
            name: 'downcase',
            signature: 'downcase',
            parameters: [],
            returnType: 'String',
            description: 'Returns a new string with all characters converted to lowercase.',
            category: 'utility',
            isClassMethod: false,
            examples: ['"HELLO".downcase # => "hello"']
        },
        {
            name: 'split',
            signature: 'split(separator, limit = nil)',
            parameters: [
                { name: 'separator', type: 'String | Char | Regex', optional: false, description: 'The separator to split on' },
                { name: 'limit', type: 'Int32?', optional: true, defaultValue: 'nil', description: 'Maximum number of splits' }
            ],
            returnType: 'Array(String)',
            description: 'Splits the string by the separator and returns an array of substrings.',
            category: 'utility',
            isClassMethod: false,
            examples: ['"a,b,c".split(",") # => ["a", "b", "c"]', '"hello world".split(" ") # => ["hello", "world"]']
        },
        {
            name: 'strip',
            signature: 'strip',
            parameters: [],
            returnType: 'String',
            description: 'Returns a new string with leading and trailing whitespace removed.',
            category: 'utility',
            isClassMethod: false,
            examples: ['"  hello  ".strip # => "hello"']
        },
        {
            name: 'starts_with?',
            signature: 'starts_with?(prefix)',
            parameters: [
                { name: 'prefix', type: 'String | Char', optional: false, description: 'Prefix to check' }
            ],
            returnType: 'Bool',
            description: 'Returns true if the string starts with the given prefix.',
            category: 'query',
            isClassMethod: false,
            examples: ['"hello".starts_with?("he") # => true', '"hello".starts_with?("lo") # => false']
        },
        {
            name: 'ends_with?',
            signature: 'ends_with?(suffix)',
            parameters: [
                { name: 'suffix', type: 'String | Char', optional: false, description: 'Suffix to check' }
            ],
            returnType: 'Bool',
            description: 'Returns true if the string ends with the given suffix.',
            category: 'query',
            isClassMethod: false,
            examples: ['"hello".ends_with?("lo") # => true', '"hello".ends_with?("he") # => false']
        },
        {
            name: 'includes?',
            signature: 'includes?(search)',
            parameters: [
                { name: 'search', type: 'String | Char | Regex', optional: false, description: 'String, character, or regex to search for' }
            ],
            returnType: 'Bool',
            description: 'Returns true if the string contains the given search pattern.',
            category: 'query',
            isClassMethod: false,
            examples: ['"hello".includes?("ell") # => true', '"hello".includes?("xyz") # => false']
        },
        {
            name: 'to_i',
            signature: 'to_i(base = 10)',
            parameters: [
                { name: 'base', type: 'Int32', optional: true, defaultValue: '10', description: 'Number base for conversion' }
            ],
            returnType: 'Int32',
            description: 'Converts the string to an integer using the specified base.',
            category: 'conversion',
            isClassMethod: false,
            examples: ['"123".to_i # => 123', '"ff".to_i(16) # => 255']
        },
        {
            name: 'to_f',
            signature: 'to_f',
            parameters: [],
            returnType: 'Float64',
            description: 'Converts the string to a floating point number.',
            category: 'conversion',
            isClassMethod: false,
            examples: ['"3.14".to_f # => 3.14']
        },
        {
            name: 'to_sym',
            signature: 'to_sym',
            parameters: [],
            returnType: 'Symbol',
            description: 'Converts the string to a symbol.',
            category: 'conversion',
            isClassMethod: false,
            examples: ['"hello".to_sym # => :hello']
        }
    ],
    // Array methods
    'Array': [
        {
            name: 'new',
            signature: 'new(size = 0, value = nil)',
            parameters: [
                { name: 'size', type: 'Int32', optional: true, defaultValue: '0', description: 'Initial size of the array' },
                { name: 'value', type: 'T?', optional: true, defaultValue: 'nil', description: 'Value to fill the array with' }
            ],
            returnType: 'Array(T)',
            description: 'Creates a new array with the specified size and initial value.',
            category: 'creation',
            isClassMethod: true,
            examples: ['Array.new(3, 0) # => [0, 0, 0]', 'Array.new # => []']
        },
        {
            name: 'size',
            signature: 'size',
            parameters: [],
            returnType: 'Int32',
            description: 'Returns the number of elements in the array.',
            category: 'query',
            isClassMethod: false,
            examples: ['[1, 2, 3].size # => 3', '[].size # => 0']
        },
        {
            name: 'empty?',
            signature: 'empty?',
            parameters: [],
            returnType: 'Bool',
            description: 'Returns true if the array is empty.',
            category: 'query',
            isClassMethod: false,
            examples: ['[].empty? # => true', '[1].empty? # => false']
        },
        {
            name: '[]',
            signature: '[](index)',
            parameters: [
                { name: 'index', type: 'Int32', optional: false, description: 'Element index' }
            ],
            returnType: 'T',
            description: 'Returns the element at the given index. Raises IndexError if out of bounds.',
            category: 'access',
            isClassMethod: false,
            examples: ['[1, 2, 3][0] # => 1', '[1, 2, 3][2] # => 3']
        },
        {
            name: '[]?',
            signature: '[]?(index)',
            parameters: [
                { name: 'index', type: 'Int32', optional: false, description: 'Element index' }
            ],
            returnType: 'T?',
            description: 'Returns the element at the given index, or nil if out of bounds.',
            category: 'access',
            isClassMethod: false,
            examples: ['[1, 2, 3][5]? # => nil']
        },
        {
            name: 'push',
            signature: 'push(value)',
            parameters: [
                { name: 'value', type: 'T', optional: false, description: 'Value to add to the array' }
            ],
            returnType: 'self',
            description: 'Adds a value to the end of the array.',
            category: 'modification',
            isClassMethod: false,
            examples: ['arr = [1, 2]; arr.push(3) # => [1, 2, 3]']
        },
        {
            name: '<<',
            signature: '<<(value)',
            parameters: [
                { name: 'value', type: 'T', optional: false, description: 'Value to add to the array' }
            ],
            returnType: 'self',
            description: 'Adds a value to the end of the array (alias for push).',
            category: 'modification',
            isClassMethod: false,
            examples: ['arr = [1, 2]; arr << 3 # => [1, 2, 3]']
        },
        {
            name: 'pop',
            signature: 'pop',
            parameters: [],
            returnType: 'T?',
            description: 'Removes and returns the last element of the array, or nil if empty.',
            category: 'modification',
            isClassMethod: false,
            examples: ['[1, 2, 3].pop # => 3', '[].pop # => nil']
        },
        {
            name: 'first',
            signature: 'first',
            parameters: [],
            returnType: 'T?',
            description: 'Returns the first element of the array, or nil if empty.',
            category: 'access',
            isClassMethod: false,
            examples: ['[1, 2, 3].first # => 1', '[].first # => nil']
        },
        {
            name: 'last',
            signature: 'last',
            parameters: [],
            returnType: 'T?',
            description: 'Returns the last element of the array, or nil if empty.',
            category: 'access',
            isClassMethod: false,
            examples: ['[1, 2, 3].last # => 3', '[].last # => nil']
        },
        {
            name: 'includes?',
            signature: 'includes?(value)',
            parameters: [
                { name: 'value', type: 'T', optional: false, description: 'Value to search for' }
            ],
            returnType: 'Bool',
            description: 'Returns true if the array contains the given value.',
            category: 'query',
            isClassMethod: false,
            examples: ['[1, 2, 3].includes?(2) # => true', '[1, 2, 3].includes?(5) # => false']
        },
        {
            name: 'each',
            signature: 'each(&block)',
            parameters: [
                { name: 'block', type: 'T -> U', optional: false, description: 'Block to execute for each element' }
            ],
            returnType: 'self',
            description: 'Calls the given block for each element in the array.',
            category: 'utility',
            isClassMethod: false,
            examples: ['[1, 2, 3].each { |x| puts x }', '[1, 2, 3].each { |x| x * 2 }']
        },
        {
            name: 'map',
            signature: 'map(&block)',
            parameters: [
                { name: 'block', type: 'T -> U', optional: false, description: 'Block to transform each element' }
            ],
            returnType: 'Array(U)',
            description: 'Returns a new array with the results of running the block for each element.',
            category: 'utility',
            isClassMethod: false,
            examples: ['[1, 2, 3].map { |x| x * 2 } # => [2, 4, 6]']
        },
        {
            name: 'select',
            signature: 'select(&block)',
            parameters: [
                { name: 'block', type: 'T -> Bool', optional: false, description: 'Block to test each element' }
            ],
            returnType: 'Array(T)',
            description: 'Returns a new array containing only the elements for which the block returns true.',
            category: 'query',
            isClassMethod: false,
            examples: ['[1, 2, 3, 4].select { |x| x.even? } # => [2, 4]']
        },
        {
            name: 'join',
            signature: 'join(separator = "")',
            parameters: [
                { name: 'separator', type: 'String', optional: true, defaultValue: '""', description: 'Separator string' }
            ],
            returnType: 'String',
            description: 'Returns a string created by joining the array elements with the separator.',
            category: 'conversion',
            isClassMethod: false,
            examples: ['["a", "b", "c"].join(", ") # => "a, b, c"', '[1, 2, 3].join("-") # => "1-2-3"']
        },
        {
            name: 'clear',
            signature: 'clear',
            parameters: [],
            returnType: 'self',
            description: 'Removes all elements from the array.',
            category: 'modification',
            isClassMethod: false,
            examples: ['arr = [1, 2, 3]; arr.clear # => []']
        },
        {
            name: 'sort',
            signature: 'sort',
            parameters: [],
            returnType: 'Array(T)',
            description: 'Returns a new array with the elements sorted in ascending order.',
            category: 'utility',
            isClassMethod: false,
            examples: ['[3, 1, 2].sort # => [1, 2, 3]']
        },
        {
            name: 'reverse',
            signature: 'reverse',
            parameters: [],
            returnType: 'Array(T)',
            description: 'Returns a new array with the elements in reverse order.',
            category: 'utility',
            isClassMethod: false,
            examples: ['[1, 2, 3].reverse # => [3, 2, 1]']
        },
        {
            name: 'uniq',
            signature: 'uniq',
            parameters: [],
            returnType: 'Array(T)',
            description: 'Returns a new array with duplicate elements removed, preserving order.',
            category: 'utility',
            isClassMethod: false,
            examples: ['[1, 2, 2, 3].uniq # => [1, 2, 3]']
        }
    ],
    // Hash methods
    'Hash': [
        {
            name: 'new',
            signature: 'new(default_value = nil)',
            parameters: [
                { name: 'default_value', type: 'V?', optional: true, defaultValue: 'nil', description: 'Default value for missing keys' }
            ],
            returnType: 'Hash(K, V)',
            description: 'Creates a new empty hash.',
            category: 'creation',
            isClassMethod: true,
            examples: ['Hash.new', 'Hash.new(0)', 'Hash.new { |h, k| k.upcase }']
        },
        {
            name: 'size',
            signature: 'size',
            parameters: [],
            returnType: 'Int32',
            description: 'Returns the number of key-value pairs in the hash.',
            category: 'query',
            isClassMethod: false,
            examples: ['{a: 1, b: 2}.size # => 2']
        },
        {
            name: 'empty?',
            signature: 'empty?',
            parameters: [],
            returnType: 'Bool',
            description: 'Returns true if the hash is empty.',
            category: 'query',
            isClassMethod: false,
            examples: ['{}.empty? # => true', '{a: 1}.empty? # => false']
        },
        {
            name: '[]',
            signature: '[](key)',
            parameters: [
                { name: 'key', type: 'K', optional: false, description: 'Key to look up' }
            ],
            returnType: 'V?',
            description: 'Returns the value associated with the given key, or nil if not found.',
            category: 'access',
            isClassMethod: false,
            examples: ['h = {a: 1, b: 2}; h[:a] # => 1', 'h[:c] # => nil']
        },
        {
            name: '[]=',
            signature: '[]=(key, value)',
            parameters: [
                { name: 'key', type: 'K', optional: false, description: 'Key to set' },
                { name: 'value', type: 'V', optional: false, description: 'Value to set' }
            ],
            returnType: 'V',
            description: 'Sets the value for the given key and returns it.',
            category: 'modification',
            isClassMethod: false,
            examples: ['h = {}; h[:a] = 1 # => 1']
        },
        {
            name: 'has_key?',
            signature: 'has_key?(key)',
            parameters: [
                { name: 'key', type: 'K', optional: false, description: 'Key to check' }
            ],
            returnType: 'Bool',
            description: 'Returns true if the hash contains the given key.',
            category: 'query',
            isClassMethod: false,
            examples: ['h = {a: 1}; h.has_key?(:a) # => true', 'h.has_key?(:b) # => false']
        },
        {
            name: 'keys',
            signature: 'keys',
            parameters: [],
            returnType: 'Array(K)',
            description: 'Returns an array of all keys in the hash.',
            category: 'query',
            isClassMethod: false,
            examples: ['{a: 1, b: 2}.keys # => [:a, :b]']
        },
        {
            name: 'values',
            signature: 'values',
            parameters: [],
            returnType: 'Array(V)',
            description: 'Returns an array of all values in the hash.',
            category: 'query',
            isClassMethod: false,
            examples: ['{a: 1, b: 2}.values # => [1, 2]']
        },
        {
            name: 'each',
            signature: 'each(&block)',
            parameters: [
                { name: 'block', type: '{K, V} -> U', optional: false, description: 'Block to execute for each key-value pair' }
            ],
            returnType: 'self',
            description: 'Calls the given block for each key-value pair in the hash.',
            category: 'utility',
            isClassMethod: false,
            examples: ['{a: 1, b: 2}.each { |k, v| puts "#{k}: #{v}" }']
        },
        {
            name: 'merge',
            signature: 'merge(other_hash)',
            parameters: [
                { name: 'other_hash', type: 'Hash(K, V)', optional: false, description: 'Hash to merge with' }
            ],
            returnType: 'Hash(K, V)',
            description: 'Returns a new hash containing the key-value pairs from both hashes.',
            category: 'utility',
            isClassMethod: false,
            examples: ['{a: 1}.merge({b: 2}) # => {a: 1, b: 2}']
        },
        {
            name: 'to_s',
            signature: 'to_s',
            parameters: [],
            returnType: 'String',
            description: 'Returns a string representation of the hash.',
            category: 'conversion',
            isClassMethod: false,
            examples: ['{a: 1, b: 2}.to_s # => "{:a => 1, :b => 2}"']
        }
    ],
    // Int32 methods
    'Int32': [
        {
            name: 'zero',
            signature: 'zero',
            parameters: [],
            returnType: 'Int32',
            description: 'Returns the zero value (0).',
            category: 'creation',
            isClassMethod: true,
            examples: ['Int32.zero # => 0']
        },
        {
            name: 'abs',
            signature: 'abs',
            parameters: [],
            returnType: 'Int32',
            description: 'Returns the absolute value of this integer.',
            category: 'utility',
            isClassMethod: false,
            examples: ['(-5).abs # => 5', '5.abs # => 5']
        },
        {
            name: 'even?',
            signature: 'even?',
            parameters: [],
            returnType: 'Bool',
            description: 'Returns true if this integer is even.',
            category: 'query',
            isClassMethod: false,
            examples: ['2.even? # => true', '3.even? # => false']
        },
        {
            name: 'odd?',
            signature: 'odd?',
            parameters: [],
            returnType: 'Bool',
            description: 'Returns true if this integer is odd.',
            category: 'query',
            isClassMethod: false,
            examples: ['2.odd? # => false', '3.odd? # => true']
        },
        {
            name: 'zero?',
            signature: 'zero?',
            parameters: [],
            returnType: 'Bool',
            description: 'Returns true if this integer is zero.',
            category: 'query',
            isClassMethod: false,
            examples: ['0.zero? # => true', '5.zero? # => false']
        },
        {
            name: 'times',
            signature: 'times(&block)',
            parameters: [
                { name: 'block', type: 'Int32 -> U', optional: false, description: 'Block to execute n times' }
            ],
            returnType: 'Array(U)',
            description: 'Executes the block n times and returns an array of the results.',
            category: 'utility',
            isClassMethod: false,
            examples: ['3.times { |i| i } # => [0, 1, 2]', '3.times { puts "hello" }']
        },
        {
            name: 'upto',
            signature: 'upto(n, &block)',
            parameters: [
                { name: 'n', type: 'Int32', optional: false, description: 'End value (inclusive)' },
                { name: 'block', type: 'Int32 -> U', optional: false, description: 'Block to execute for each value' }
            ],
            returnType: 'Array(U)',
            description: 'Executes the block for each integer from self to n (inclusive).',
            category: 'utility',
            isClassMethod: false,
            examples: ['1.upto(3) { |i| i } # => [1, 2, 3]']
        },
        {
            name: 'downto',
            signature: 'downto(n, &block)',
            parameters: [
                { name: 'n', type: 'Int32', optional: false, description: 'End value (inclusive)' },
                { name: 'block', type: 'Int32 -> U', optional: false, description: 'Block to execute for each value' }
            ],
            returnType: 'Array(U)',
            description: 'Executes the block for each integer from self down to n (inclusive).',
            category: 'utility',
            isClassMethod: false,
            examples: ['3.downto(1) { |i| i } # => [3, 2, 1]']
        }
    ]
};
// Utility functions for working with tier 1 methods
function getTier1Methods(typeName) {
    return exports.TIER1_METHODS[typeName] || [];
}
function getTier1Method(typeName, methodName) {
    const methods = getTier1Methods(typeName);
    return methods.find(method => method.name === methodName);
}
function getTier1MethodsByCategory(typeName, category) {
    const methods = getTier1Methods(typeName);
    return methods.filter(method => method.category === category);
}
function getAllTier1MethodNames() {
    const allNames = [];
    for (const [typeName, methods] of Object.entries(exports.TIER1_METHODS)) {
        allNames.push(...methods.map(m => `${typeName}#${m.name}`));
    }
    return allNames;
}
//# sourceMappingURL=tier1-methods.js.map