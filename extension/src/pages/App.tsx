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
import { useState } from "react";
import { usePermissions } from "../hooks/usePermissions";
import { JumpscareSettings } from "../components/JumpscareSettings";

export default function App() {
  const monitoring = useMonitoring();
  const { request, requesting } = usePermissions();
  const [denied, setDenied] = useState(false);

  async function toggle() {
    if (monitoring.running) {
      monitoring.command({ type: "stop" });
      return;
    }

    setDenied(false);

    if (await request()) {
      monitoring.command({ type: "start" });
    } else {
      setDenied(true);
    }
  }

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
              disabled={monitoring.disabled || requesting}
              onClick={toggle}
            >
              {monitoring.running ? "Stop" : "Start"}
            </Button>

            <TextField
              key={monitoring.interval}
              label="Interval (ms)"
              type="number"
              size="small"
              disabled={monitoring.disabled}
              defaultValue={monitoring.interval}
              slotProps={{
                htmlInput: { min: 33, max: 5000, step: 1 },
              }}
              onBlur={(event) => {
                const ms = Number(event.target.value);

                if (Number.isInteger(ms) && ms >= 33 && ms <= 5000) {
                  monitoring.command({ type: "interval", ms });
                } else {
                  event.target.value = String(monitoring.interval);
                }
              }}
            />
          </Stack>
          <Typography>
            {monitoring.error ||
              (denied ? "Camera access unavailable." : monitoring.status)}
          </Typography>{" "}
          <Typography>{monitoring.info}</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <Stack spacing={1}>
              <Typography variant="h6">Live camera</Typography>
              {monitoring.camera && (
                <img src={monitoring.camera} alt="Live camera" width="100%" />
              )}
            </Stack>

            <Stack spacing={1}>
              <Typography variant="h6">Model input</Typography>

              {monitoring.face && (
                <img src={monitoring.face} alt="Model input" width={224} />
              )}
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
            onReset={() => monitoring.command({ type: "reset" })}
          />
          <Divider />
          <JumpscareSettings
            settings={monitoring.settings}
            labels={monitoring.labels}
            disabled={monitoring.disabled}
            onChange={(settings) =>
              monitoring.command({ type: "settings", settings })
            }
            onTest={() => monitoring.command({ type: "test" })}
          />
          {monitoring.jumpscareError && (
            <Typography color="error">{monitoring.jumpscareError}</Typography>
          )}
          <Divider />
          <StatisticsTable
            statistics={monitoring.statistics}
            labels={monitoring.labels}
            onReset={() => monitoring.command({ type: "reset" })}
          />
        </Stack>
      </Container>
    </>
  );
}
