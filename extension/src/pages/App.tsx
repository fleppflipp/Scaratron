import {
  Button,
  Container,
  CssBaseline,
  Divider,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { StatisticsTable } from "../components/StatisticsTable";
import { useMonitoring } from "../hooks/useMonitoring";

export default function App() {
  const monitoring = useMonitoring();

  const sortedScores = [...monitoring.scores].sort((a, b) => b.score - a.score);

  return (
    <>
      <CssBaseline />

      <Container maxWidth="md">
        <Stack spacing={2} sx={{ py: 3 }}>
          <Typography variant="h4">Scaratron</Typography>

          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <Button
              variant="outlined"
              onClick={monitoring.running ? monitoring.stop : monitoring.start}
            >
              {monitoring.running ? "Stop" : "Start"}
            </Button>

            <TextField
              label="Interval (ms)"
              type="number"
              size="small"
              defaultValue={200}
              slotProps={{
                htmlInput: { min: 33, max: 5000, step: 1 },
              }}
              onChange={(event) =>
                monitoring.setIntervalMs(Number(event.target.value))
              }
            />
          </Stack>

          <Typography>{monitoring.status}</Typography>
          <Typography>{monitoring.info}</Typography>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <Stack spacing={1}>
              <Typography variant="h6">Live camera</Typography>

              <video
                ref={monitoring.videoRef}
                autoPlay
                muted
                playsInline
                width={480}
                style={{ maxWidth: "100%" }}
              />
            </Stack>

            <Stack spacing={1}>
              <Typography variant="h6">Model input</Typography>

              <canvas
                ref={monitoring.previewRef}
                width={224}
                height={224}
                style={{ maxWidth: "100%" }}
              />
            </Stack>
          </Stack>

          <Typography variant="body2">{monitoring.timing}</Typography>

          <Divider />

          <Typography variant="h6">Current prediction</Typography>

          <Stack spacing={0.5}>
            {sortedScores.map(({ label, score }) => (
              <Typography key={label}>
                {label}: {(score * 100).toFixed(1)}%
              </Typography>
            ))}
          </Stack>

          <Divider />

          <StatisticsTable
            statistics={monitoring.statistics}
            labels={monitoring.labels}
            onReset={monitoring.resetStatistics}
          />
        </Stack>
      </Container>
    </>
  );
}
