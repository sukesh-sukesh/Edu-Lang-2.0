import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('Study Tools Data Schemas', () => {
  it('should validate structured Quiz format', () => {
    const mockQuiz = {
      title: 'Thermodynamics Assessment',
      questions: [
        {
          id: 'q1',
          question: 'What is the First Law of Thermodynamics?',
          options: [
            'Conservation of Energy',
            'Entropy always increases',
            'Absolute zero cannot be reached',
            'None of the above',
          ],
          correctIndex: 0,
          explanation: 'Energy cannot be created or destroyed, only transformed.',
        },
      ],
    };

    assert.ok(mockQuiz.questions.length > 0);
    const q = mockQuiz.questions[0];
    assert.equal(typeof q.question, 'string');
    assert.equal(q.options.length, 4);
    assert.equal(typeof q.correctIndex, 'number');
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    assert.ok(q.explanation.length > 0);
  });

  it('should validate structured Flashcards format', () => {
    const mockFlashcards = {
      deckTitle: 'Biology Concepts',
      cards: [
        {
          id: 'c1',
          front: 'What is Mitochondria?',
          back: 'The powerhouse of the cell generating ATP through respiration.',
          hint: 'Organelle with inner folds called cristae',
          category: 'Cell Biology',
        },
      ],
    };

    assert.ok(mockFlashcards.cards.length > 0);
    const card = mockFlashcards.cards[0];
    assert.ok(card.front.length > 0);
    assert.ok(card.back.length > 0);
    assert.ok(card.category.length > 0);
  });

  it('should validate Key Concepts schema', () => {
    const mockConcepts = {
      concepts: [
        {
          term: 'Osmosis',
          definition: 'Net movement of water molecules across a semipermeable membrane.',
          importance: 'Maintains turgor pressure in plant cells and homeostasis in animal cells.',
          example: 'Plant roots absorbing moisture from soil.',
        },
      ],
    };

    assert.ok(mockConcepts.concepts.length > 0);
    const concept = mockConcepts.concepts[0];
    assert.equal(concept.term, 'Osmosis');
    assert.ok(concept.definition.length > 0);
    assert.ok(concept.importance.length > 0);
    assert.ok(concept.example.length > 0);
  });
});
