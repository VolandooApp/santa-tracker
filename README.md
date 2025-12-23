# Santa Tracker 🎅

Inserts Santa's Christmas Eve flight data into FluxionDB for live tracking visualization.

## What it does

This script takes Santa's route waypoints and:

- Interpolates positions to generate per-second location data
- Uploads the data to FluxionDB for real-time consumption

## Setup

### Prerequisites

- [Bun](https://bun.sh) runtime

### Installation

```bash
bun install
```

### Configuration

Create a `.env` file with your FluxionDB credentials:

```
FLUXIONDB_URL=your_fluxiondb_url
FLUXIONDB_API_KEY=your_api_key
```

## Usage

```bash
bun start
```

This will clear any existing Santa tracking data and insert the new interpolated route.

## Data Format

The `santa.json` file contains waypoints with arrival/departure timestamps and coordinates. The script interpolates between these points to create smooth tracking data.
