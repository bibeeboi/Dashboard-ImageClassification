# ML Experiment Dashboard - Frontend

React + TypeScript frontend for the Machine Learning Experiment Dashboard with pastel green color scheme.

## Tech Stack

- **React 18** with TypeScript
- **Vite** for fast development and building
- **Tailwind CSS v4** with custom pastel color palette
- **React Router** for navigation
- **TanStack Query** for data fetching and caching
- **Recharts** for data visualization
- **Axios** for API calls
- **Lucide React** for icons

## Color Palette

Based on color theory with pastel green as the primary color:

- **Primary**: Pastel Green `#B8E6C8` - harmony, growth, ML/research
- **Secondary**: Pastel Blue `#B8D4E3` - analogous (210°), trust, data
- **Accent**: Pastel Coral `#F4B8B8` - complementary (350°), CTA, highlight
- **Warning**: Pastel Orange `#F4D4A8` - warnings, cautions
- **Background**: `#F8F9FA` - clean, minimal
- **Surface**: `#FFFFFF` - cards, modals

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Backend running on `http://localhost:8000`

### Installation

```bash
cd frontend
npm install
```

### Development

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

### Build

```bash
npm run build
```

Output will be in the `dist/` folder.

### Preview Production Build

```bash
npm run preview
```

## Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── layout/          # Sidebar, Header, Layout
│   │   ├── charts/          # Chart components
│   │   ├── cards/           # Card components
│   │   ├── tables/          # Table components
│   │   └── common/          # Reusable UI components
│   ├── pages/
│   │   ├── Dashboard/       # Dashboard overview
│   │   ├── Experiments/     # Experiment list & detail
│   │   ├── Comparison/      # Model comparison
│   │   ├── Prediction/      # Image prediction
│   │   └── History/         # Prediction history
│   ├── hooks/               # Custom React hooks
│   ├── services/            # API service layer
│   ├── types/               # TypeScript type definitions
│   ├── utils/               # Utility functions
│   ├── routes/              # Route configuration
│   ├── App.tsx              # Main app component
│   └── main.tsx             # App entry point
├── .env                     # Environment variables
├── vite.config.ts           # Vite configuration
├── tailwind.config.js       # Tailwind configuration
└── package.json
```

## Pages

### Dashboard
- Summary cards (total experiments, best accuracy, best F1-score, available models)
- Performance charts by category and data variant
- Quick action buttons

### Experiments
- List all 32 experiments with filtering and search
- Filter by category, architecture, and data variant
- Pagination support
- Click to view experiment details

### Experiment Detail
- Full experiment metadata
- Performance metrics (accuracy, precision, recall, F1-score)
- Classification report per class
- Confusion matrix visualization

### Comparison
- Select 2-8 experiments to compare
- Side-by-side metrics table
- Bar charts for accuracy and F1-score comparison

### Prediction
- Upload image (drag & drop or file picker)
- Select 1-8 models for prediction
- Single prediction or comparison mode
- Display results with confidence and inference time

### History
- View prediction history with pagination
- Filter by experiment ID
- Delete predictions

## Environment Variables

Create a `.env` file in the frontend directory:

```env
VITE_API_URL=http://localhost:8000/api/v1
```

## API Integration

The frontend connects to the backend API at `/api/v1`. All API calls are defined in `src/services/api.ts`.

### Endpoints Used

- `GET /health` - Backend health check
- `GET /experiments` - List experiments
- `GET /experiments/:id` - Get experiment detail
- `POST /experiments/compare` - Compare experiments
- `POST /predict/:id` - Single model prediction
- `POST /predict/compare` - Multi-model comparison
- `GET /predictions/` - Prediction history
- `DELETE /predictions/:id` - Delete prediction

## Features

- ✅ Responsive design (mobile, tablet, desktop)
- ✅ Pastel color scheme based on color theory
- ✅ Real-time backend status indicator
- ✅ Image upload with drag & drop
- ✅ Model selection with multi-select support
- ✅ Interactive charts and visualizations
- ✅ Confusion matrix visualization
- ✅ Loading states and error handling
- ✅ Pagination and filtering
- ✅ Toast notifications (coming soon)

## Development Notes

- All components use TypeScript for type safety
- TanStack Query handles caching and refetching
- Tailwind CSS v4 with custom theme configuration
- Proxy configured in Vite to avoid CORS issues during development
- Lazy loading for routes (coming soon)

## Deployment

### Vercel

```bash
npm install -g vercel
vercel --prod
```

### Netlify

```bash
npm run build
# Upload dist/ folder to Netlify
```

### Manual

```bash
npm run build
# Serve dist/ folder with any static file server
```

## Troubleshooting

### Backend Connection Issues

If you see "Backend Offline" in the header:
1. Make sure backend is running on `http://localhost:8000`
2. Check `VITE_API_URL` in `.env` file
3. Check browser console for CORS errors

### Image Upload Fails

- Ensure image is JPG or PNG format
- Check file size (max 10MB)
- Verify backend prediction endpoint is working

### Charts Not Rendering

- Check browser console for errors
- Verify experiment data is loading correctly
- Try refreshing the page

## License

MIT
