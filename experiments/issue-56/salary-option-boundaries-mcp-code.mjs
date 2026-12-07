import { mcpInspectionCode } from './mcp-inspection-code.mjs';
import { inspectSalaryFormReview } from './inspect-salary-form-review.mjs';
import { inspectSalaryOptionBoundaries } from './inspect-salary-option-boundaries.mjs';
process.stdout.write(
  mcpInspectionCode(
    inspectSalaryFormReview,
    null,
    inspectSalaryOptionBoundaries
  )
);
