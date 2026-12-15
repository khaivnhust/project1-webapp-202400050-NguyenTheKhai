import React from 'react';
import {
  Box,
  Chip,
  FormControl,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Slider,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import SkipPreviousIcon from '@mui/icons-material/SkipPrevious';
import NavigateBeforeIcon from '@mui/icons-material/NavigateBefore';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import SkipNextIcon from '@mui/icons-material/SkipNext';

const EVENT_LABELS = {
  step: { label: 'Thực thi', color: 'default' },
  call: { label: 'Gọi hàm', color: 'primary' },
  return: { label: 'Trả về', color: 'success' },
  exception: { label: 'Ngoại lệ', color: 'error' },
};

const SPEEDS = [0.25, 0.5, 1, 2, 4];

export default function PlaybackControls({
  stepIndex,
  totalSteps,
  currentEvent,
  isPlaying,
  speed,
  onSpeedChange,
  onFirst,
  onPrev,
  onTogglePlay,
  onNext,
  onLast,
  onSeek,
}) {
  const disabled = totalSteps <= 0;
  const atStart = disabled || stepIndex <= 0;
  const atEnd = disabled || stepIndex >= totalSteps - 1;
  const eventInfo = EVENT_LABELS[currentEvent] || null;

  return (
    <Paper
      square
      elevation={3}
      sx={{
        px: 2,
        py: 1,
        borderTop: '1px solid',
        borderColor: 'divider',
        bgcolor: '#ffffff',
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        alignItems="center"
      >
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Tooltip title="Về bước đầu">
            <span>
              <IconButton size="small" onClick={onFirst} disabled={atStart}>
                <SkipPreviousIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Bước trước (←)">
            <span>
              <IconButton size="small" onClick={onPrev} disabled={atStart}>
                <NavigateBeforeIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={isPlaying ? 'Tạm dừng (Space)' : 'Phát tự động (Space)'}>
            <span>
              <IconButton
                color="primary"
                onClick={onTogglePlay}
                disabled={totalSteps <= 1}
                sx={{
                  bgcolor: 'primary.main',
                  color: '#fff',
                  '&:hover': { bgcolor: 'primary.dark' },
                  '&.Mui-disabled': { bgcolor: 'action.disabledBackground' },
                }}
              >
                {isPlaying ? <PauseIcon /> : <PlayArrowIcon />}
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Bước tiếp (→)">
            <span>
              <IconButton size="small" onClick={onNext} disabled={atEnd}>
                <NavigateNextIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Đến bước cuối">
            <span>
              <IconButton size="small" onClick={onLast} disabled={atEnd}>
                <SkipNextIcon />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        <Box sx={{ flexGrow: 1, width: '100%', px: 1 }}>
          <Slider
            size="small"
            min={0}
            max={Math.max(0, totalSteps - 1)}
            value={disabled ? 0 : stepIndex}
            disabled={totalSteps <= 1}
            onChange={(_, val) => onSeek(Array.isArray(val) ? val[0] : val)}
            valueLabelDisplay="auto"
            valueLabelFormat={(v) => `Bước ${v + 1}`}
          />
        </Box>

        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flexShrink: 0 }}>
          {eventInfo && (
            <Chip
              size="small"
              label={eventInfo.label}
              color={eventInfo.color}
              variant="outlined"
            />
          )}

          <Typography
            variant="body2"
            sx={{ fontWeight: 600, minWidth: 105, textAlign: 'center' }}
          >
            {disabled ? 'Bước 0 / 0' : `Bước ${stepIndex + 1} / ${totalSteps}`}
          </Typography>

          <FormControl size="small" sx={{ minWidth: 78 }}>
            <Select
              value={speed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              aria-label="Tốc độ"
            >
              {SPEEDS.map((s) => (
                <MenuItem key={s} value={s}>
                  {s}x
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Stack>
    </Paper>
  );
}
