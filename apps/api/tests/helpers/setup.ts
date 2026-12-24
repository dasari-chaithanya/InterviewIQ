// tests/helpers/setup.ts
import dotenv from 'dotenv';
dotenv.config({ path: '.env.test' });

// Google sign-in answers 503 when unconfigured, so token checks need a client ID.
process.env.GOOGLE_CLIENT_ID ||= 'test-client-id.example';

// Global teardown or mocks can go here if needed.
