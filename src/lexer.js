/**
 * @fileoverview Lexer - Tokenizes Z80 assembly source code into discrete tokens
 * 
 * The lexer performs lexical analysis (tokenization) of assembly source code,
 * converting raw text into a stream of tokens that can be processed by the parser.
 * 
 * Features:
 * - Supports multiple number formats: $hex, 0xhex, %binary, decimal, nnH
 * - Handles strings, comments, labels, mnemonics, registers, directives
 * - Tracks line and column numbers for error reporting
 * - Classifies identifiers as labels, mnemonics, registers, or directives
 * 
 * @module lexer
 * @requires ./constants
 */

import { TOKEN, MNEMONICS, REGISTERS, DIRECTIVES } from './constants.js';

/**
 * Lexer class - Tokenizes Z80 assembly source code
 * 
 * Converts raw assembly source text into a stream of tokens with type information,
 * line/column tracking, and proper classification of identifiers.
 * 
 * @class
 * @example
 * const lexer = new Lexer('LD A, 5\nHALT');
 * const tokens = lexer.tokenize();
 * // Returns: [
 * //   { type: 'MNEMONIC', value: 'LD', line: 1, column: 1 },
 * //   { type: 'REGISTER', value: 'A', line: 1, column: 4 },
 * //   { type: 'COMMA', value: ',', line: 1, column: 5 },
 * //   { type: 'NUMBER', value: 5, raw: '5', line: 1, column: 7 },
 * //   ...
 * // ]
 */
export class Lexer {
  /**
   * Creates a new Lexer instance
   * 
   * @param {string} source - Assembly source code to tokenize
   */
  constructor(source) {
    /** @type {string} */
    this.source = source;
    
    /** @type {number} Current position in source string */
    this.pos = 0;
    
    /** @type {number} Current line number (1-based) */
    this.line = 1;
    
    /** @type {number} Current column number (1-based) */
    this.column = 1;
    
    /** @type {Array<Object>} Array of generated tokens */
    this.tokens = [];
  }

  /**
   * Main entry point - tokenize entire source code
   * 
   * Scans through the source code character by character, generating tokens
   * for all recognized patterns. Returns an array of token objects with type,
   * value, line, and column information.
   * 
   * @returns {Array<Object>} Array of token objects with properties:
   *   - type: Token type (TOKEN enum value)
   *   - value: Token value (string, number, etc.)
   *   - raw: Original text (for numbers)
   *   - line: Line number where token appears
   *   - column: Column number where token starts
   * 
   * @example
   * const lexer = new Lexer('.ORG $4200\nLD A, 5');
   * const tokens = lexer.tokenize();
   * // Returns array of tokens ending with EOF token
   */
  tokenize() {
    while (!this.isAtEnd()) {
      this.scanToken();
    }
    this.tokens.push(this.makeToken(TOKEN.EOF, ''));
    return this.tokens;
  }

  /**
   * Scans a single token from the source
   * 
   * Analyzes the current character and dispatches to appropriate
   * scanning method based on character type. Handles whitespace,
   * comments, newlines, numbers, strings, identifiers, and operators.
   * 
   * @private
   */
  scanToken() {
    this.skipWhitespace();
    if (this.isAtEnd()) return;

    const char = this.peek();

    // Comments
    if (char === ';') {
      this.scanComment();
      return;
    }

    // Newlines (significant in assembly)
    if (char === '\n') {
      this.tokens.push(this.makeToken(TOKEN.NEWLINE, '\\n'));
      this.advance();
      this.line++;
      this.column = 1;
      return;
    }

    // Numbers: $hex, 0xhex, %binary, decimal, or decimalH
    // Check if $ is followed by hex digit (then it's $hex), otherwise it's current address operator
    if (this.isDigit(char) || char === '%') {
      this.scanNumber();
      return;
    }
    
    // Handle $hex format for numbers (must be followed by hex digit)
    if (char === '$') {
      const next = this.peekNext();
      if (next && this.isHexDigit(next)) {
        this.scanNumber();
        return;
      }
      // Standalone $ is current address operator
      this.tokens.push(this.makeToken(TOKEN.OPERATOR, '$'));
      this.advance();
      return;
    }

    // Strings
    if (char === '"' || char === "'") {
      this.scanString(char);
      return;
    }

    // Identifiers (labels, mnemonics, registers, directives)
    if (this.isAlpha(char) || char === '_' || char === '.') {
      this.scanIdentifier();
      return;
    }

    // Single-character tokens
    const singleChars = {
      '(': TOKEN.LPAREN,
      ')': TOKEN.RPAREN,
      ',': TOKEN.COMMA,
      ':': TOKEN.COLON,
      '+': TOKEN.OPERATOR,
      '-': TOKEN.OPERATOR,
      '*': TOKEN.OPERATOR,
      '/': TOKEN.OPERATOR,
      '$': TOKEN.OPERATOR  // Current address
    };

    if (singleChars[char]) {
      this.tokens.push(this.makeToken(singleChars[char], char));
      this.advance();
      return;
    }

    // Unknown character - record error but continue
    this.tokens.push(this.makeToken('ERROR', char));
    this.advance();
  }

  /**
   * Scans a numeric literal
   * 
   * Supports multiple number formats:
   * - Hexadecimal: $FF, 0xFF, FFH
   * - Binary: %10101010
   * - Decimal: 255
   * 
   * @private
   */
  scanNumber() {
    const startCol = this.column;
    let value = '';

    if (this.peek() === '$') {
      // Hex: $FF
      this.advance();
      while (this.isHexDigit(this.peek())) {
        value += this.advance();
      }
      this.tokens.push({
        type: TOKEN.NUMBER,
        value: parseInt(value, 16),
        raw: '$' + value,
        line: this.line,
        column: startCol
      });
    } else if (this.peek() === '%') {
      // Binary: %10101010
      this.advance();
      while (this.peek() === '0' || this.peek() === '1') {
        value += this.advance();
      }
      this.tokens.push({
        type: TOKEN.NUMBER,
        value: parseInt(value, 2),
        raw: '%' + value,
        line: this.line,
        column: startCol
      });
    } else {
      // Decimal or hex with H suffix
      while (this.isHexDigit(this.peek())) {
        value += this.advance();
      }
      if (this.peek()?.toUpperCase() === 'H') {
        this.advance();
        this.tokens.push({
          type: TOKEN.NUMBER,
          value: parseInt(value, 16),
          raw: value + 'H',
          line: this.line,
          column: startCol
        });
      } else {
        this.tokens.push({
          type: TOKEN.NUMBER,
          value: parseInt(value, 10),
          raw: value,
          line: this.line,
          column: startCol
        });
      }
    }
  }

  /**
   * Scans an identifier and classifies it
   * 
   * Identifiers can be:
   * - Labels (user-defined symbols)
   * - Mnemonics (Z80 instructions)
   * - Registers (A, B, HL, etc.)
   * - Directives (.ORG, .DB, etc.)
   * 
   * Classification is based on lookup in constants tables.
   * Handles special case of AF' register.
   * 
   * @private
   */
  scanIdentifier() {
    const startCol = this.column;
    let value = '';

    while (this.isAlphaNumeric(this.peek()) || this.peek() === '_' || this.peek() === '.') {
      value += this.advance();
    }

    // Check for AF' special case
    if (value.toUpperCase() === 'AF' && this.peek() === "'") {
      value += this.advance();
    }

    const upper = value.toUpperCase();

    // Classify the identifier
    let type;
    if (MNEMONICS.has(upper)) {
      type = TOKEN.MNEMONIC;
    } else if (REGISTERS.has(upper)) {
      type = TOKEN.REGISTER;
    } else if (DIRECTIVES.has(upper)) {
      type = TOKEN.DIRECTIVE;
    } else {
      type = TOKEN.LABEL;
    }

    this.tokens.push({
      type: type,
      value: upper,
      raw: value,
      line: this.line,
      column: startCol
    });
  }

  /**
   * Scans a comment (everything after ';' until newline)
   * 
   * Comments are preserved in the token stream but ignored
   * by the parser. Useful for debugging and source preservation.
   * 
   * @private
   */
  scanComment() {
    const startCol = this.column;
    let value = '';
    this.advance(); // skip ;
    while (!this.isAtEnd() && this.peek() !== '\n') {
      value += this.advance();
    }
    // Comments can be discarded or kept for debugging
    this.tokens.push({
      type: TOKEN.COMMENT,
      value: value.trim(),
      line: this.line,
      column: startCol
    });
  }

  /**
   * Scans a string literal
   * 
   * Supports both single and double quotes. String contents
   * are stored as-is without escape sequence processing.
   * 
   * @private
   * @param {string} quote - Quote character (' or ")
   */
  scanString(quote) {
    const startCol = this.column;
    let value = '';
    this.advance(); // skip opening quote
    while (!this.isAtEnd() && this.peek() !== quote && this.peek() !== '\n') {
      value += this.advance();
    }
    if (this.peek() === quote) {
      this.advance(); // skip closing quote
    }
    this.tokens.push({
      type: TOKEN.STRING,
      value: value,
      line: this.line,
      column: startCol
    });
  }

  // Helper methods
  
  /**
   * Creates a token object with current position information
   * 
   * @private
   * @param {string} type - Token type
   * @param {*} value - Token value
   * @returns {Object} Token object with type, value, line, column
   */
  makeToken(type, value) {
    return { type, value, line: this.line, column: this.column };
  }

  /**
   * Peeks at current character without advancing
   * 
   * @private
   * @returns {string|undefined} Current character or undefined if at end
   */
  peek() {
    return this.source[this.pos];
  }

  /**
   * Peeks at next character without advancing
   * 
   * @private
   * @returns {string|undefined} Next character or undefined
   */
  peekNext() {
    return this.source[this.pos + 1];
  }

  /**
   * Advances position and returns current character
   * 
   * Increments column counter. Line counter is handled
   * separately when newlines are encountered.
   * 
   * @private
   * @returns {string} Character at current position before advancing
   */
  advance() {
    const char = this.source[this.pos++];
    this.column++;
    return char;
  }

  /**
   * Checks if lexer has reached end of source
   * 
   * @private
   * @returns {boolean} True if at end of source
   */
  isAtEnd() {
    return this.pos >= this.source.length;
  }

  /**
   * Skips whitespace characters (space, tab, carriage return)
   * 
   * Does not skip newlines as they are significant tokens
   * in assembly language.
   * 
   * @private
   */
  skipWhitespace() {
    while (!this.isAtEnd() && (this.peek() === ' ' || this.peek() === '\t' || this.peek() === '\r')) {
      this.advance();
    }
  }

  /**
   * Checks if character is a decimal digit
   * 
   * @private
   * @param {string} c - Character to check
   * @returns {boolean} True if character is 0-9
   */
  isDigit(c) { return c >= '0' && c <= '9'; }
  
  /**
   * Checks if character is a hexadecimal digit
   * 
   * @private
   * @param {string} c - Character to check
   * @returns {boolean} True if character is 0-9, A-F, or a-f
   */
  isHexDigit(c) { return this.isDigit(c) || (c >= 'A' && c <= 'F') || (c >= 'a' && c <= 'f'); }
  
  /**
   * Checks if character is an alphabetic letter
   * 
   * @private
   * @param {string} c - Character to check
   * @returns {boolean} True if character is A-Z or a-z
   */
  isAlpha(c) { return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z'); }
  
  /**
   * Checks if character is alphanumeric
   * 
   * @private
   * @param {string} c - Character to check
   * @returns {boolean} True if character is letter or digit
   */
  isAlphaNumeric(c) { return this.isAlpha(c) || this.isDigit(c); }
}

