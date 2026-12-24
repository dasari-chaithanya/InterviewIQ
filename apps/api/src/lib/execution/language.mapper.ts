import { ProgrammingLanguage } from '@prisma/client';

export const Judge0LanguageMapper = {
  toJudge0(language: ProgrammingLanguage): number {
    switch (language) {
      case 'JAVASCRIPT': return 63; // Node.js
      case 'TYPESCRIPT': return 74; // TypeScript
      case 'PYTHON': return 71;     // Python 3
      case 'JAVA': return 62;       // Java
      case 'C': return 50;          // C (GCC)
      case 'CPP': return 54;        // C++ (GCC)
      case 'GO': return 60;         // Go
      case 'RUST': return 73;       // Rust
      default: return 63;
    }
  },

  fromJudge0(id: number): ProgrammingLanguage {
    switch (id) {
      case 63: return 'JAVASCRIPT';
      case 74: return 'TYPESCRIPT';
      case 71: return 'PYTHON';
      case 62: return 'JAVA';
      case 50: return 'C';
      case 54: return 'CPP';
      case 60: return 'GO';
      case 73: return 'RUST';
      default: return 'JAVASCRIPT';
    }
  }
};
