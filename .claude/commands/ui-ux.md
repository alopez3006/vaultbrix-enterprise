# UI/UX Review Skill

Review and improve UI components following Vaultbrix design patterns and best practices.

## Tech Stack
- **CSS Framework:** Tailwind CSS
- **Component Library:** DaisyUI (semantic class names)
- **Charts:** Tremor (AreaChart, DonutChart, BarList)
- **Icons:** Heroicons

## Review Checklist

### 1. Responsiveness (Mobile-First)
- Use `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` pattern
- Test breakpoints: `sm:` (640px), `md:` (768px), `lg:` (1024px), `xl:` (1280px)
- Avoid fixed widths that break on mobile

### 2. Touch Targets
- Minimum 44x44px for interactive elements
- Use `p-3` or larger for buttons on mobile
- Adequate spacing between clickable items

### 3. Loading States
- Always show loading indicators
- Use DaisyUI: `<span className="loading loading-spinner" />`
- Avoid fixed heights (`h-32`, `h-64`) for loading states - use padding (`py-8`)

### 4. Empty States
- Provide helpful messages when no data
- Use padding (`py-8`) not fixed heights
- Include action buttons when appropriate

### 5. Accessibility
- Use semantic HTML (`<button>`, `<nav>`, `<main>`)
- Never use `<div onClick>` - use `<button>` instead
- Include `aria-label` for icon-only buttons
- Ensure sufficient color contrast

### 6. Whitespace Optimization
- Avoid nested `min-h-screen` (layout already has it)
- Use responsive padding: `py-8 lg:py-12` not `py-20`
- Hero sections: `min-h-[50vh]` not `min-h-[70vh]`

### 7. Null-Safe Formatting
```tsx
// Always guard number formatting
typeof value === 'number' ? value.toFixed(1) : '0'
```

### 8. DaisyUI Patterns
```tsx
// Buttons
<button className="btn btn-primary">Primary</button>
<button className="btn btn-ghost">Ghost</button>

// Cards
<div className="card bg-base-100 shadow-xl">
  <div className="card-body">
    <h2 className="card-title">Title</h2>
  </div>
</div>

// Alerts
<div className="alert alert-info">Message</div>

// Loading
<span className="loading loading-spinner loading-md" />
```

### 9. Tremor Charts (Need Fixed Heights)
```tsx
// Charts require fixed heights to render
<AreaChart className="h-72" data={data} />
<DonutChart className="h-64" data={data} />
```

### 10. Vaultbrix Brand Colors
```tsx
// Swiss precision theme
const colors = {
  primary: '#2563eb',    // Trust blue
  secondary: '#dc2626',  // Swiss red accent
  success: '#16a34a',    // Status green
  warning: '#ca8a04',    // Caution yellow
  neutral: '#374151',    // Professional gray
}
```

## Task

When invoked, I will:
1. Read the specified component file(s)
2. Check against the review checklist above
3. Identify specific issues with line numbers
4. Provide concrete fix suggestions with code examples

$ARGUMENTS
