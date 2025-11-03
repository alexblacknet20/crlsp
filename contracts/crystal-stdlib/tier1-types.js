"use strict";
/**
 * Tier 1 Standard Library Types for Crystal Language Server
 * Essential types that every Crystal developer commonly uses
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TIER1_TYPES = void 0;
exports.getTier1TypeNames = getTier1TypeNames;
exports.getTier1Type = getTier1Type;
exports.isTier1Type = isTier1Type;
exports.getTier1Methods = getTier1Methods;
exports.getTier1Method = getTier1Method;
exports.TIER1_TYPES = [
    // Core Language Types
    {
        name: 'Object',
        module: 'core',
        kind: 'class',
        documentation: 'The base class of all Crystal objects. Provides fundamental methods that are available to all objects.',
        methods: [
            {
                name: 'class',
                signature: 'class',
                parameters: [],
                returnType: 'Class',
                documentation: 'Returns the class of this object.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'to_s',
                signature: 'to_s',
                parameters: [],
                returnType: 'String',
                documentation: 'Returns a string representation of this object.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'inspect',
                signature: 'inspect',
                parameters: [],
                returnType: 'String',
                documentation: 'Returns a detailed string representation of this object, useful for debugging.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'hash',
                signature: 'hash',
                parameters: [],
                returnType: 'UInt64',
                documentation: 'Returns a hash value for this object.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: '==',
                signature: '==(other)',
                parameters: [
                    { name: 'other', type: 'Object', description: 'Object to compare with' }
                ],
                returnType: 'Bool',
                documentation: 'Returns true if this object is equal to the other object.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: '===',
                signature: '===(other)',
                parameters: [
                    { name: 'other', type: 'Object', description: 'Object to compare with' }
                ],
                returnType: 'Bool',
                documentation: 'Case equality operator. Used in case when statements.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'nil?',
                signature: 'nil?',
                parameters: [],
                returnType: 'Bool',
                documentation: 'Returns true if this object is nil.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'responds_to?',
                signature: 'responds_to?(name)',
                parameters: [
                    { name: 'name', type: 'String | Symbol', description: 'Method name to check' }
                ],
                returnType: 'Bool',
                documentation: 'Returns true if this object responds to the given method name.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'try',
                signature: 'try(&block)',
                parameters: [
                    { name: 'block', type: '-> T', isBlock: true, description: 'Block to execute' }
                ],
                returnType: 'T?',
                documentation: 'Executes the block and returns its result, or nil if an exception was raised.',
                isClassMethod: false,
                isInstanceMethod: true
            }
        ],
        constants: []
    },
    // String Type
    {
        name: 'String',
        module: 'core',
        kind: 'class',
        documentation: 'A sequence of Unicode characters. Strings are immutable in Crystal.',
        inherits: ['Object'],
        methods: [
            {
                name: 'new',
                signature: 'new(capacity = 64)',
                parameters: [
                    { name: 'capacity', type: 'Int32', defaultValue: '64', description: 'Initial capacity of the string buffer' }
                ],
                returnType: 'String',
                documentation: 'Creates a new empty string with the specified initial capacity.',
                isClassMethod: true,
                isInstanceMethod: false
            },
            {
                name: 'size',
                signature: 'size',
                parameters: [],
                returnType: 'Int32',
                documentation: 'Returns the number of Unicode characters in the string.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'bytesize',
                signature: 'bytesize',
                parameters: [],
                returnType: 'Int32',
                documentation: 'Returns the number of bytes in the string\'s UTF-8 encoding.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'empty?',
                signature: 'empty?',
                parameters: [],
                returnType: 'Bool',
                documentation: 'Returns true if the string is empty.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: '[]',
                signature: '[](index)',
                parameters: [
                    { name: 'index', type: 'Int32', description: 'Character index' }
                ],
                returnType: 'Char',
                documentation: 'Returns the character at the given index.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: '[]?',
                signature: '[]?(index)',
                parameters: [
                    { name: 'index', type: 'Int32', description: 'Character index' }
                ],
                returnType: 'Char?',
                documentation: 'Returns the character at the given index, or nil if out of bounds.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'upcase',
                signature: 'upcase',
                parameters: [],
                returnType: 'String',
                documentation: 'Returns a new string with all characters converted to uppercase.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'downcase',
                signature: 'downcase',
                parameters: [],
                returnType: 'String',
                documentation: 'Returns a new string with all characters converted to lowercase.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'capitalize',
                signature: 'capitalize',
                parameters: [],
                returnType: 'String',
                documentation: 'Returns a new string with the first character uppercase and the rest lowercase.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'split',
                signature: 'split(separator, limit = nil)',
                parameters: [
                    { name: 'separator', type: 'String | Char | Regex', description: 'The separator to split on' },
                    { name: 'limit', type: 'Int32?', defaultValue: 'nil', description: 'Maximum number of splits' }
                ],
                returnType: 'Array(String)',
                documentation: 'Splits the string by the separator and returns an array of substrings.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'join',
                signature: 'join(separator)',
                parameters: [
                    { name: 'separator', type: 'String', description: 'Separator string' }
                ],
                returnType: 'String',
                documentation: 'Joins array elements into a string separated by the given separator.',
                isClassMethod: true,
                isInstanceMethod: false
            },
            {
                name: 'strip',
                signature: 'strip',
                parameters: [],
                returnType: 'String',
                documentation: 'Returns a new string with leading and trailing whitespace removed.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'lstrip',
                signature: 'lstrip',
                parameters: [],
                returnType: 'String',
                documentation: 'Returns a new string with leading whitespace removed.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'rstrip',
                signature: 'rstrip',
                parameters: [],
                returnType: 'String',
                documentation: 'Returns a new string with trailing whitespace removed.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'starts_with?',
                signature: 'starts_with?(prefix)',
                parameters: [
                    { name: 'prefix', type: 'String | Char', description: 'Prefix to check' }
                ],
                returnType: 'Bool',
                documentation: 'Returns true if the string starts with the given prefix.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'ends_with?',
                signature: 'ends_with?(suffix)',
                parameters: [
                    { name: 'suffix', type: 'String | Char', description: 'Suffix to check' }
                ],
                returnType: 'Bool',
                documentation: 'Returns true if the string ends with the given suffix.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'includes?',
                signature: 'includes?(search)',
                parameters: [
                    { name: 'search', type: 'String | Char | Regex', description: 'String, character, or regex to search for' }
                ],
                returnType: 'Bool',
                documentation: 'Returns true if the string contains the given search pattern.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'gsub',
                signature: 'gsub(pattern, replacement)',
                parameters: [
                    { name: 'pattern', type: 'String | Regex', description: 'Pattern to replace' },
                    { name: 'replacement', type: 'String', description: 'Replacement string' }
                ],
                returnType: 'String',
                documentation: 'Returns a new string with all occurrences of the pattern replaced.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'sub',
                signature: 'sub(pattern, replacement)',
                parameters: [
                    { name: 'pattern', type: 'String | Regex', description: 'Pattern to replace' },
                    { name: 'replacement', type: 'String', description: 'Replacement string' }
                ],
                returnType: 'String',
                documentation: 'Returns a new string with the first occurrence of the pattern replaced.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'to_i',
                signature: 'to_i(base = 10)',
                parameters: [
                    { name: 'base', type: 'Int32', defaultValue: '10', description: 'Number base for conversion' }
                ],
                returnType: 'Int32',
                documentation: 'Converts the string to an integer using the specified base.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'to_f',
                signature: 'to_f',
                parameters: [],
                returnType: 'Float64',
                documentation: 'Converts the string to a floating point number.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'to_sym',
                signature: 'to_sym',
                parameters: [],
                returnType: 'Symbol',
                documentation: 'Converts the string to a symbol.',
                isClassMethod: false,
                isInstanceMethod: true
            }
        ],
        constants: []
    },
    // Array Type
    {
        name: 'Array',
        module: 'core',
        kind: 'class',
        documentation: 'A generic collection type that stores elements in a specific order. Arrays are dynamically sized and can contain elements of any type.',
        inherits: ['Object'],
        includes: ['Indexable(T)', 'Iterable(T)'],
        methods: [
            {
                name: 'new',
                signature: 'new(size = 0, value = nil)',
                parameters: [
                    { name: 'size', type: 'Int32', defaultValue: '0', description: 'Initial size of the array' },
                    { name: 'value', type: 'T?', defaultValue: 'nil', description: 'Value to fill the array with' }
                ],
                returnType: 'Array(T)',
                documentation: 'Creates a new array with the specified size and initial value.',
                isClassMethod: true,
                isInstanceMethod: false
            },
            {
                name: 'size',
                signature: 'size',
                parameters: [],
                returnType: 'Int32',
                documentation: 'Returns the number of elements in the array.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'empty?',
                signature: 'empty?',
                parameters: [],
                returnType: 'Bool',
                documentation: 'Returns true if the array is empty.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: '[]',
                signature: '[](index)',
                parameters: [
                    { name: 'index', type: 'Int32', description: 'Element index' }
                ],
                returnType: 'T',
                documentation: 'Returns the element at the given index. Raises IndexError if out of bounds.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: '[]?',
                signature: '[]?(index)',
                parameters: [
                    { name: 'index', type: 'Int32', description: 'Element index' }
                ],
                returnType: 'T?',
                documentation: 'Returns the element at the given index, or nil if out of bounds.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: '[]=',
                signature: '[]=(index, value)',
                parameters: [
                    { name: 'index', type: 'Int32', description: 'Element index' },
                    { name: 'value', type: 'T', description: 'Value to set' }
                ],
                returnType: 'T',
                documentation: 'Sets the element at the given index and returns the value.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'push',
                signature: 'push(value : T)',
                parameters: [
                    { name: 'value', type: 'T', description: 'Value to add to the array' }
                ],
                returnType: 'self',
                documentation: 'Adds a value to the end of the array.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: '<<',
                signature: '<<(value : T)',
                parameters: [
                    { name: 'value', type: 'T', description: 'Value to add to the array' }
                ],
                returnType: 'self',
                documentation: 'Adds a value to the end of the array (alias for push).',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'pop',
                signature: 'pop',
                parameters: [],
                returnType: 'T?',
                documentation: 'Removes and returns the last element of the array, or nil if empty.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'shift',
                signature: 'shift',
                parameters: [],
                returnType: 'T?',
                documentation: 'Removes and returns the first element of the array, or nil if empty.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'unshift',
                signature: 'unshift(value : T)',
                parameters: [
                    { name: 'value', type: 'T', description: 'Value to add to the beginning' }
                ],
                returnType: 'self',
                documentation: 'Adds a value to the beginning of the array.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'first',
                signature: 'first',
                parameters: [],
                returnType: 'T?',
                documentation: 'Returns the first element of the array, or nil if empty.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'last',
                signature: 'last',
                parameters: [],
                returnType: 'T?',
                documentation: 'Returns the last element of the array, or nil if empty.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'includes?',
                signature: 'includes?(value)',
                parameters: [
                    { name: 'value', type: 'T', description: 'Value to search for' }
                ],
                returnType: 'Bool',
                documentation: 'Returns true if the array contains the given value.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'index',
                signature: 'index(value)',
                parameters: [
                    { name: 'value', type: 'T', description: 'Value to find' }
                ],
                returnType: 'Int32?',
                documentation: 'Returns the index of the first occurrence of the value, or nil if not found.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'each',
                signature: 'each(&block)',
                parameters: [
                    { name: 'block', type: 'T -> U', isBlock: true, description: 'Block to execute for each element' }
                ],
                returnType: 'self',
                documentation: 'Calls the given block for each element in the array.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'map',
                signature: 'map(&block)',
                parameters: [
                    { name: 'block', type: 'T -> U', isBlock: true, description: 'Block to transform each element' }
                ],
                returnType: 'Array(U)',
                documentation: 'Returns a new array with the results of running the block for each element.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'select',
                signature: 'select(&block)',
                parameters: [
                    { name: 'block', type: 'T -> Bool', isBlock: true, description: 'Block to test each element' }
                ],
                returnType: 'Array(T)',
                documentation: 'Returns a new array containing only the elements for which the block returns true.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'reject',
                signature: 'reject(&block)',
                parameters: [
                    { name: 'block', type: 'T -> Bool', isBlock: true, description: 'Block to test each element' }
                ],
                returnType: 'Array(T)',
                documentation: 'Returns a new array containing only the elements for which the block returns false.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'join',
                signature: 'join(separator = "")',
                parameters: [
                    { name: 'separator', type: 'String', defaultValue: '""', description: 'Separator string' }
                ],
                returnType: 'String',
                documentation: 'Returns a string created by joining the array elements with the separator.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'clear',
                signature: 'clear',
                parameters: [],
                returnType: 'self',
                documentation: 'Removes all elements from the array.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'reverse',
                signature: 'reverse',
                parameters: [],
                returnType: 'Array(T)',
                documentation: 'Returns a new array with the elements in reverse order.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'sort',
                signature: 'sort',
                parameters: [],
                returnType: 'Array(T)',
                documentation: 'Returns a new array with the elements sorted in ascending order.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'sort_by',
                signature: 'sort_by(&block)',
                parameters: [
                    { name: 'block', type: 'T -> U', isBlock: true, description: 'Block to compute sort key' }
                ],
                returnType: 'Array(T)',
                documentation: 'Returns a new array sorted by the values returned by the block.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'uniq',
                signature: 'uniq',
                parameters: [],
                returnType: 'Array(T)',
                documentation: 'Returns a new array with duplicate elements removed, preserving order.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'sample',
                signature: 'sample(n = 1)',
                parameters: [
                    { name: 'n', type: 'Int32', defaultValue: '1', description: 'Number of elements to sample' }
                ],
                returnType: 'Array(T)',
                documentation: 'Returns a random sample of n elements from the array.',
                isClassMethod: false,
                isInstanceMethod: true
            }
        ],
        constants: []
    },
    // Hash Type
    {
        name: 'Hash',
        module: 'core',
        kind: 'class',
        documentation: 'A collection of key-value pairs. Hashes provide fast lookup of values by their keys.',
        inherits: ['Object'],
        includes: ['Indexable(K)', 'Iterable({K, V})'],
        methods: [
            {
                name: 'new',
                signature: 'new(default_value = nil, &block)',
                parameters: [
                    { name: 'default_value', type: 'V?', defaultValue: 'nil', description: 'Default value for missing keys' },
                    { name: 'block', type: 'K -> V', isBlock: true, description: 'Block to compute default values' }
                ],
                returnType: 'Hash(K, V)',
                documentation: 'Creates a new hash with optional default value or block.',
                isClassMethod: true,
                isInstanceMethod: false
            },
            {
                name: 'size',
                signature: 'size',
                parameters: [],
                returnType: 'Int32',
                documentation: 'Returns the number of key-value pairs in the hash.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'empty?',
                signature: 'empty?',
                parameters: [],
                returnType: 'Bool',
                documentation: 'Returns true if the hash is empty.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: '[]',
                signature: '[](key)',
                parameters: [
                    { name: 'key', type: 'K', description: 'Key to look up' }
                ],
                returnType: 'V?',
                documentation: 'Returns the value associated with the given key, or nil if not found.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: '[]=',
                signature: '[]=(key, value)',
                parameters: [
                    { name: 'key', type: 'K', description: 'Key to set' },
                    { name: 'value', type: 'V', description: 'Value to set' }
                ],
                returnType: 'V',
                documentation: 'Sets the value for the given key and returns it.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'has_key?',
                signature: 'has_key?(key)',
                parameters: [
                    { name: 'key', type: 'K', description: 'Key to check' }
                ],
                returnType: 'Bool',
                documentation: 'Returns true if the hash contains the given key.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'has_value?',
                signature: 'has_value?(value)',
                parameters: [
                    { name: 'value', type: 'V', description: 'Value to check' }
                ],
                returnType: 'Bool',
                documentation: 'Returns true if the hash contains the given value.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'keys',
                signature: 'keys',
                parameters: [],
                returnType: 'Array(K)',
                documentation: 'Returns an array of all keys in the hash.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'values',
                signature: 'values',
                parameters: [],
                returnType: 'Array(V)',
                documentation: 'Returns an array of all values in the hash.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'each',
                signature: 'each(&block)',
                parameters: [
                    { name: 'block', type: '{K, V} -> U', isBlock: true, description: 'Block to execute for each key-value pair' }
                ],
                returnType: 'self',
                documentation: 'Calls the given block for each key-value pair in the hash.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'each_key',
                signature: 'each_key(&block)',
                parameters: [
                    { name: 'block', type: 'K -> U', isBlock: true, description: 'Block to execute for each key' }
                ],
                returnType: 'self',
                documentation: 'Calls the given block for each key in the hash.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'each_value',
                signature: 'each_value(&block)',
                parameters: [
                    { name: 'block', type: 'V -> U', isBlock: true, description: 'Block to execute for each value' }
                ],
                returnType: 'self',
                documentation: 'Calls the given block for each value in the hash.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'merge',
                signature: 'merge(other_hash)',
                parameters: [
                    { name: 'other_hash', type: 'Hash(K, V)', description: 'Hash to merge with' }
                ],
                returnType: 'Hash(K, V)',
                documentation: 'Returns a new hash containing the key-value pairs from both hashes.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'select',
                signature: 'select(&block)',
                parameters: [
                    { name: 'block', type: '{K, V} -> Bool', isBlock: true, description: 'Block to test each key-value pair' }
                ],
                returnType: 'Hash(K, V)',
                documentation: 'Returns a new hash containing only the pairs for which the block returns true.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'reject',
                signature: 'reject(&block)',
                parameters: [
                    { name: 'block', type: '{K, V} -> Bool', isBlock: true, description: 'Block to test each key-value pair' }
                ],
                returnType: 'Hash(K, V)',
                documentation: 'Returns a new hash containing only the pairs for which the block returns false.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'invert',
                signature: 'invert',
                parameters: [],
                returnType: 'Hash(V, K)',
                documentation: 'Returns a new hash with keys and values swapped.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'to_s',
                signature: 'to_s',
                parameters: [],
                returnType: 'String',
                documentation: 'Returns a string representation of the hash.',
                isClassMethod: false,
                isInstanceMethod: true
            }
        ],
        constants: []
    },
    // Numeric Types
    {
        name: 'Int32',
        module: 'core',
        kind: 'struct',
        documentation: '32-bit signed integer type. Commonly used for counting and indexing.',
        inherits: ['Int'],
        methods: [
            {
                name: 'zero',
                signature: 'zero',
                parameters: [],
                returnType: 'Int32',
                documentation: 'Returns the zero value (0).',
                isClassMethod: true,
                isInstanceMethod: false
            },
            {
                name: 'abs',
                signature: 'abs',
                parameters: [],
                returnType: 'Int32',
                documentation: 'Returns the absolute value of this integer.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'even?',
                signature: 'even?',
                parameters: [],
                returnType: 'Bool',
                documentation: 'Returns true if this integer is even.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'odd?',
                signature: 'odd?',
                parameters: [],
                returnType: 'Bool',
                documentation: 'Returns true if this integer is odd.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'zero?',
                signature: 'zero?',
                parameters: [],
                returnType: 'Bool',
                documentation: 'Returns true if this integer is zero.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'times',
                signature: 'times(&block)',
                parameters: [
                    { name: 'block', type: 'Int32 -> U', isBlock: true, description: 'Block to execute n times' }
                ],
                returnType: 'Array(U)',
                documentation: 'Executes the block n times and returns an array of the results.',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'upto',
                signature: 'upto(n, &block)',
                parameters: [
                    { name: 'n', type: 'Int32', description: 'End value (inclusive)' },
                    { name: 'block', type: 'Int32 -> U', isBlock: true, description: 'Block to execute for each value' }
                ],
                returnType: 'Array(U)',
                documentation: 'Executes the block for each integer from self to n (inclusive).',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'downto',
                signature: 'downto(n, &block)',
                parameters: [
                    { name: 'n', type: 'Int32', description: 'End value (inclusive)' },
                    { name: 'block', type: 'Int32 -> U', isBlock: true, description: 'Block to execute for each value' }
                ],
                returnType: 'Array(U)',
                documentation: 'Executes the block for each integer from self down to n (inclusive).',
                isClassMethod: false,
                isInstanceMethod: true
            },
            {
                name: 'step',
                signature: 'step(to, step, &block)',
                parameters: [
                    { name: 'to', type: 'Int32', description: 'End value' },
                    { name: 'step', type: 'Int32', description: 'Step size' },
                    { name: 'block', type: 'Int32 -> U', isBlock: true, description: 'Block to execute for each value' }
                ],
                returnType: 'Array(U)',
                documentation: 'Executes the block for each integer from self to to with the given step.',
                isClassMethod: false,
                isInstanceMethod: true
            }
        ],
        constants: []
    }
];
// Export utility functions for working with tier 1 types
function getTier1TypeNames() {
    return exports.TIER1_TYPES.map(type => type.name);
}
function getTier1Type(name) {
    return exports.TIER1_TYPES.find(type => type.name === name);
}
function isTier1Type(name) {
    return getTier1TypeNames().includes(name);
}
function getTier1Methods(typeName) {
    const type = getTier1Type(typeName);
    return type ? type.methods : [];
}
function getTier1Method(typeName, methodName) {
    const methods = getTier1Methods(typeName);
    return methods.find(method => method.name === methodName);
}
//# sourceMappingURL=tier1-types.js.map