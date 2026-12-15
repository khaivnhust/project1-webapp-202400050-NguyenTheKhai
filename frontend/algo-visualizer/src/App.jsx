import React, { useEffect, useState } from 'react';
import {
  Alert,
  AppBar,
  Box,
  Chip,
  CircularProgress,
  Container,
  Paper,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material';
import CodeIcon from '@mui/icons-material/Code';
import { fetchLanguages } from './api/traceApi';

const LANGUAGE_LABELS = {
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  python: 'Python',
};

export default function App() {
  const [languages, setLanguages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchLanguages()
      .then((data) => {
        if (active) {
          setLanguages(Array.isArray(data) ? data : []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Không thể kết nối tới máy chủ backend');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar position="static" elevation={1}>
        <Toolbar>
          <CodeIcon sx={{ mr: 1.5 }} />
          <Typography variant="h6" component="div" sx={{ fontWeight: 600 }}>
            Trực quan hóa thuật toán
          </Typography>
        </Toolbar>
      </AppBar>

      <Container maxWidth="md" sx={{ py: 4 }}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Trạng thái kết nối máy chủ
          </Typography>
          {loading && (
            <Stack direction="row" spacing={1.5} alignItems="center">
              <CircularProgress size={20} />
              <Typography color="text.secondary">
                Đang tải danh sách ngôn ngữ hỗ trợ...
              </Typography>
            </Stack>
          )}
          {!loading && error && <Alert severity="error">{error}</Alert>}
          {!loading && !error && (
            <Stack spacing={2}>
              <Alert severity="success">
                Đã kết nối thành công tới API backend qua Vite proxy.
              </Alert>
              <Box>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  Ngôn ngữ hỗ trợ:
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {languages.map((lang) => (
                    <Chip
                      key={lang}
                      label={LANGUAGE_LABELS[lang] || lang}
                      color="primary"
                      variant="outlined"
                    />
                  ))}
                </Stack>
              </Box>
            </Stack>
          )}
        </Paper>
      </Container>
    </Box>
  );
}
