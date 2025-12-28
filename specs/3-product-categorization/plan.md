# Implementation Plan: Product Categorization: Hardware Items and Wooden Sheets

**Branch**: `3-product-categorization` | **Date**: 2025-12-27 | **Spec**: specs/3-product-categorization/spec.md
**Input**: Feature specification from `/specs/[###-feature-name]/spec.md`

**Note**: This template is filled in by the `/sp.plan` command. See `.specify/templates/commands/plan.md` for the execution workflow.

## Summary

Update the existing products table to support categorization of items into two types: Hardware Items and Wooden Sheets. This involves database schema changes to add product_type ENUM and specifications JSONB fields, conditional form rendering for different product types, tabbed inventory interface, and proper handling of complex specifications for wooden sheets.

## Technical Context

**Language/Version**: TypeScript/JavaScript, Next.js React framework
**Primary Dependencies**: Supabase for database and storage, React for UI components, PostgreSQL for database
**Storage**: PostgreSQL database with JSONB support, Supabase storage for images
**Testing**: Jest for unit tests, React Testing Library for component tests
**Target Platform**: Web application (Next.js)
**Project Type**: Web application
**Performance Goals**: Maintain same performance as current implementation, support typical inventory operations under 2 seconds
**Constraints**: Must preserve existing product data during migration, maintain backward compatibility where possible
**Scale/Scope**: Support existing inventory size and user base without degradation

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Based on the project constitution, this implementation plan follows:
- Test-first approach: Unit tests will be written for new components and functions
- Integration testing: For database schema changes and API interactions
- Observability: Proper logging for debugging and monitoring
- Simplicity: Minimal changes to existing codebase, focused approach

## Project Structure

### Documentation (this feature)

```text
specs/3-product-categorization/
├── plan.md              # This file (/sp.plan command output)
├── research.md          # Phase 0 output (/sp.plan command)
├── data-model.md        # Phase 1 output (/sp.plan command)
├── quickstart.md        # Phase 1 output (/sp.plan command)
├── contracts/           # Phase 1 output (/sp.plan command)
└── tasks.md             # Phase 2 output (/sp.tasks command - NOT created by /sp.plan)
```

### Source Code (repository root)

```text
src/
├── components/
│   ├── products/
│   │   ├── AddProductForm.tsx      # New conditional form component
│   │   ├── InventoryList.tsx       # Updated with tabbed interface
│   │   └── EditProductForm.tsx     # New form for editing products
│   └── ui/
├── lib/
│   ├── supabase/
│   │   ├── client.ts               # Supabase client setup
│   │   └── types.ts                # Updated types with new schema
│   └── validations/
│       └── products.ts             # Product validation schemas
├── app/
│   ├── inventory/
│   │   ├── page.tsx                # Updated inventory page with tabs
│   │   └── components/
│   └── products/
│       └── add/
│           └── page.tsx            # Add product page
└── types/
    └── product.ts                  # Updated product type definitions
```

**Structure Decision**: Web application structure chosen since this is an inventory management web application. The implementation will add new components for product management and update existing pages to support the new categorization feature.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| JSONB specifications field | Required for flexible storage of wooden sheet attributes | Separate tables would be more complex and less flexible for varying attributes |