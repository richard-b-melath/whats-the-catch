import { z } from 'zod';

// Zod otherwise tries `new Function`, which the content security policy forbids. Import
// `z` from here, so this always runs before any schema is made.
z.config({ jitless: true });

export { z };
