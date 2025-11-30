import { useEffect, useState } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, PointElement, LineElement, Title, Tooltip, Legend} from 'chart.js';
import axiosInstance from '../api/axiosInstance';
import type { RevenueByDayDto } from '../types';
import { Spinner, Alert } from 'react-bootstrap';

// Đăng ký các thành phần cần thiết cho Chart.js
ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend
);

interface RevenueChartProps {
    daysToFetch: number;
}

const RevenueChart = ({ daysToFetch }: RevenueChartProps) => {
    const [chartData, setChartData] = useState<RevenueByDayDto[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchChartData = async () => {
            setIsLoading(true); // Luôn set loading khi đổi ngày
            try {
                const response = await axiosInstance.get<RevenueByDayDto[]>('/api/dashboard/revenue-over-time', {
                    params: { days: daysToFetch } // 3. Dùng prop `daysToFetch`
                });
                setChartData(response.data);
            } catch (err) {
                setError('Không thể tải dữ liệu biểu đồ.');
            } finally {
                setIsLoading(false);
            }
        };
        fetchChartData();
    }, [daysToFetch]);

    if (isLoading) return <div className="text-center p-4"><Spinner animation="border" size="sm" /></div>;
    if (error) return <Alert variant="danger">{error}</Alert>;

    const data = {
        labels: chartData.map(d => d.date), // Các nhãn ngày ở trục X
        datasets: [
            {
                label: 'Doanh thu (VND)',
                data: chartData.map(d => d.revenue), // Dữ liệu doanh thu ở trục Y
                backgroundColor: 'rgba(54, 162, 235, 0.6)',
                borderColor: 'rgba(54, 162, 235, 1)',
                borderWidth: 1,
            },
        ],
    };

    const options = {
        responsive: true,
        plugins: {
            legend: {
                position: 'top' as const,
            },
            title: {
                display: true,
                text: `Doanh thu ${daysToFetch} ngày qua`,
            },
            tooltip: {
                callbacks: {
                    label: function(context: any) {
                        let label = context.dataset.label || '';
                        if (label) {
                            label += ': ';
                        }
                        if (context.parsed.y !== null) {
                            label += new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(context.parsed.y);
                        }
                        return label;
                    }
                }
            }
        },
        scales: {
            y: {
                ticks: {
                    // Định dạng trục Y cho đẹp
                    callback: function(value: any) {
                         return new Intl.NumberFormat('vi-VN', {
                            notation: 'compact', // 1,000,000 -> 1 Tr
                            maximumFractionDigits: 1
                         }).format(value);
                    }
                }
            }
        }
    };
    if (daysToFetch > 15) {
         return <Line options={options} data={data} />;
    }

    return <Bar options={options} data={data} />;
};

export default RevenueChart;