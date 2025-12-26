import { useEffect, useState, useRef } from "react";
import type { FormEvent, ChangeEvent } from "react";
import axiosInstance from "../api/axiosInstance";
import {Table, Spinner, Alert, Button, Modal as BootstrapModal, Form, Card, Row, Col} from "react-bootstrap";
import type { User, RegisterRequest, UpdateUserRequest } from "../types";
import { toast } from 'react-toastify';

const AVAILABLE_ROLES = ["Nhân viên", "Thu ngân", "Quản lý", "Bếp", "Pha chế"];

type FormDataType = Partial<RegisterRequest & UpdateUserRequest>;

const UserManagementPage = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // State cho tìm kiếm
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>("all");
  // State cho Modal
  const [showModal, setShowModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formData, setFormData] = useState<FormDataType>({});

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchUsers = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await axiosInstance.get<User[]>("/api/users");
      setUsers(response.data);
    } catch (err) {
      setError("Không thể tải danh sách người dùng.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleShowAddModal = () => {
    setEditingUser(null);
    setFormData({
      fullName: "",
      username: "",
      email: "",
      password: "",
      role: "Nhân viên",
    });
    setShowModal(true);
  };

  const handleShowEditModal = (user: User) => {
    setEditingUser(user);
    setFormData({
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      role: user.roles[0] || "Nhân viên",
    });
    setShowModal(true);
  };

  // SỬA LỖI 2: Cung cấp kiểu dữ liệu đầy đủ và chính xác nhất cho 'e'
  const handleInputChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editingUser) {
        await axiosInstance.put(`/api/users/${editingUser.id}`, {
          email: formData.email,
          phoneNumber: formData.phoneNumber,
          role: formData.role,
          fullName: formData.fullName,
        });
        toast.success("Cập nhật người dùng thành công!");
      } else {
        await axiosInstance.post("/api/account/register", formData);
        toast.success("Thêm người dùng mới thành công!");
      }
      setShowModal(false);
      await fetchUsers();
    } catch (err: any) {
      const errorMessage = err.response?.data || (editingUser ? 'Sửa thất bại!' : 'Thêm thất bại!');
      toast.error(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (window.confirm("Bạn có chắc chắn muốn vô hiệu hóa người dùng này?")) {
      try {
        await axiosInstance.delete(`/api/users/${userId}`);
        toast.success("Vô hiệu hóa người dùng thành công.");
        await fetchUsers();
      } catch (err: any) {
        const errorMessage = err.response?.data || 'Vô hiệu hóa thất bại!';
        toast.error(errorMessage);
      }
    }
  };

  const filteredUsers = users.filter((user) => {
    const matchesRole =
      selectedRole === "all" ||
      (user.roles && user.roles.includes(selectedRole));

    const matchesSearchTerm =
      (user.fullName?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (user.userName?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (user.email?.toLowerCase() || "").includes(searchTerm.toLowerCase());

    return matchesRole && matchesSearchTerm;
  });

  const handleImportClick = () => {
        // Kích hoạt click vào input file ẩn
        fileInputRef.current?.click();
    };

const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.name.match(/\.(xlsx|xls)$/)) {
            toast.error("Vui lòng chọn file Excel (.xlsx, .xls)");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);

        const toastId = toast.loading("Đang tải lên và xử lý...", { position: "top-center" });

        try {
            const response = await axiosInstance.post('/api/account/import', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            
            const { message, errors } = response.data;
            const hasErrors = errors && errors.length > 0;

            if (hasErrors) {
                toast.update(toastId, { 
                    render: `${message} (Có ${errors.length} dòng lỗi)`, 
                    type: "warning", // Màu vàng cảnh báo
                    isLoading: false, 
                    autoClose: 5000 
                });
                
                setTimeout(() => {
                     alert("Chi tiết các dòng bị lỗi:\n\n" + errors.join("\n"));
                }, 500);
            } else {
                toast.update(toastId, { 
                    render: message, 
                    type: "success", 
                    isLoading: false, 
                    autoClose: 3000 
                });
            }
            fetchUsers();

        } catch (err: any) {
            toast.update(toastId, { 
                render: err.response?.data || "Lỗi khi import file.", 
                type: "error", 
                isLoading: false, 
                autoClose: 4000 
            });
        } finally {
            // Reset ô input để chọn lại được file cũ nếu cần sửa
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };


  if (isLoading) return <Spinner animation="border" />;
  if (error) return <Alert variant="danger">{error}</Alert>;

  return (
    <Card className="mt-4">
      <Card.Header>
        <Row className="align-items-center">
          <Col md={4}>
            <h2 className="mb-md-0 mb-2">Quản lý Nhân viên</h2>
          </Col>
          <Col md={8}>
            <div className="d-flex justify-content-end">
              {/* lọc role */}
              <Form.Select
                className="me-2"
                style={{ maxWidth: "200px" }}
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
              >
                <option value="all">Tất cả vai trò</option>
                {AVAILABLE_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </Form.Select>

              <Form.Control
                type="text"
                placeholder="Tìm theo tên, username, email..."
                className="me-2"
                style={{ maxWidth: "300px" }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <Button variant="primary" onClick={handleShowAddModal} className="me-2">
                + Thêm mới
              </Button>
              <input 
                type="file" 
                hidden 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept=".xlsx, .xls" 
                />
              <Button variant="success" onClick={handleImportClick} className="me-1">
                Import Excel
              </Button>
            </div>
          </Col>
        </Row>
      </Card.Header>
      <Card.Body>
        <Table striped bordered hover responsive>
          <thead>
            <tr>
              <th>Tên đầy đủ</th>
              <th>Tên đăng nhập</th>
              <th>Email</th>
              <th>Vai trò</th>
              <th>Hành động</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map((user) => (
              <tr key={user.id}>
                <td>{user.fullName}</td>
                <td>{user.userName}</td>
                <td>{user.email}</td>
                <td>{user.roles.join(", ")}</td>
                <td>
                  <Button
                    variant="outline-secondary"
                    size="sm"
                    className="me-2"
                    onClick={() => handleShowEditModal(user)}
                  >
                    Sửa
                  </Button>
                  <Button
                    variant="outline-danger"
                    size="sm"
                    onClick={() => handleDeleteUser(user.id)}
                  >
                    Vô hiệu hóa
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card.Body>
      <BootstrapModal
        show={showModal}
        onHide={() => setShowModal(false)}
        centered
      >
        <BootstrapModal.Header closeButton>
          <BootstrapModal.Title>
            {editingUser ? "Sửa thông tin Nhân viên" : "Thêm Nhân viên mới"}
          </BootstrapModal.Title>
        </BootstrapModal.Header>
        <BootstrapModal.Body>
          <Form onSubmit={handleSave}>
            {!editingUser && (
              <>
                <Form.Group className="mb-3">
                  <Form.Label>Tên đăng nhập</Form.Label>
                  <Form.Control
                    type="text"
                    name="username"
                    value={formData.username || ""}
                    onChange={handleInputChange}
                    required
                  />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Mật khẩu</Form.Label>
                  <Form.Control
                    type="password"
                    name="password"
                    value={formData.password || ""}
                    onChange={handleInputChange}
                    required
                  />
                </Form.Group>
              </>
            )}

            <Form.Group className="mb-3">
              <Form.Label>Tên đầy đủ</Form.Label>
              <Form.Control
                type="text"
                name="fullName"
                value={formData.fullName || ""}
                onChange={handleInputChange}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Email</Form.Label>
              <Form.Control
                type="email"
                name="email"
                value={formData.email || ""}
                onChange={handleInputChange}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Số điện thoại</Form.Label>
              <Form.Control
                type="text"
                name="phoneNumber"
                value={formData.phoneNumber || ""}
                onChange={handleInputChange}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Vai trò</Form.Label>
              <Form.Select
                name="role"
                value={formData.role || "Nhân viên"}
                onChange={handleInputChange}
              >
                {AVAILABLE_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <div className="d-flex justify-content-end">
              <Button
                variant="secondary"
                onClick={() => setShowModal(false)}
                className="me-2"
              >
                Hủy
              </Button>
              <Button variant="primary" type="submit" disabled={isSaving}>
                {isSaving ? "Đang lưu..." : "Lưu"}
              </Button>
            </div>
          </Form>
        </BootstrapModal.Body>
      </BootstrapModal>
    </Card>
  );
};

export default UserManagementPage;
