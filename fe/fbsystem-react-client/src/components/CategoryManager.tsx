import { useEffect, useState } from "react";
import type { FormEvent, ChangeEvent } from "react";
import type { CategoryDto, CategoryCreateDto } from "../types";
import axiosInstance from "../api/axiosInstance";
import { Alert, Button, Card, Spinner, Table, Modal as BootstrapModal, Form, Col, Row} from "react-bootstrap";
import { toast } from 'react-toastify';


const CategoryManager = () => {
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryDto | null>(null);
  const [formData, setFormData] = useState<CategoryCreateDto>({
    name: '',
    targetStation: 0,
  });

  const fetchCategories = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await axiosInstance.get<CategoryDto[]>("/api/categories");
      setCategories(response.data);
    } catch (err) {
      setError("Không thể tải danh sách danh mục");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleShowAddModal = () => {
    setEditingCategory(null);
    setFormData({ name: "", targetStation: 0 });
    setShowModal(true);
  };

  const handleShowEditModal = (category: CategoryDto) => {
    setEditingCategory(category);
    setFormData({ name: category.name, targetStation: category.targetStation });
    setShowModal(true);
  };

  const handleInputChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    const processedValue =
      name === "targetStation" ? parseInt(value, 10) : value;
    setFormData((prev) => ({ ...prev, [name]: processedValue }));
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editingCategory) {
        await axiosInstance.put(`/api/categories/${editingCategory.categoryId}`, formData);
        toast.success("Cập nhật danh mục thành công!");
      } else {
        await axiosInstance.post("/api/categories", formData);
        toast.success("Thêm danh mục mới thành công!");
      }
      setShowModal(false);
      await fetchCategories();
    } catch (err: any) {
      const errorMessage = err.response?.data || (editingCategory ? 'Sửa danh mục thất bại!' : 'Thêm danh mục thất bại!');
      toast.error(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (categoryId: number) => {
    if (window.confirm("Bạn có chắc chắn muốn xóa danh mục này?")) {
      try {
        await axiosInstance.delete(`/api/categories/${categoryId}`);
        toast.success("Xóa danh mục thành công.");
        await fetchCategories();
      } catch (err: any) {
        const errorMessage = err.response?.data || 'Xóa danh mục thất bại!';
        toast.error(errorMessage);
      }
    }
  };

  //tìm kiếm
  const filteredCategories = categories.filter((cat) =>
    cat.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading) return <Spinner animation="border" size="sm" />;
  if (error) return <Alert variant="danger">{error}</Alert>;

  return (
    <Card>
      <Card.Header>
        <Row className="align-items-center">
          <Col sm={5} md={6}>
            <h3 className="mb-sm-0 mb-2">Danh sách Danh mục</h3>
          </Col>
          <Col sm={7} md={6}>
            <div className="d-flex justify-content-end">
              <Form.Control
                type="text"
                placeholder="Tìm danh mục..."
                className="me-2"
                style={{ maxWidth: "250px" }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <Button variant="primary" onClick={handleShowAddModal}>
                + Thêm mới
              </Button>
            </div>
          </Col>
        </Row>
      </Card.Header>
      <Card.Body>
        <Table striped bordered hover responsive>
          <thead>
            <tr>
              <th>Tên danh mục</th>
              <th>Nơi chế biến</th>
              <th>Hành động</th>
            </tr>
          </thead>
          <tbody>
            {filteredCategories.map((cat) => (
              <tr key={cat.categoryId}>
                <td>{cat.name}</td>
                <td>{cat.targetStation === 0 ? "Bếp" : "Bar"}</td>
                <td>
                  <Button
                    variant="outline-secondary"
                    size="sm"
                    className="me-2"
                    onClick={() => handleShowEditModal(cat)}
                  >
                    Sửa
                  </Button>
                  <Button
                    variant="outline-danger"
                    size="sm"
                    onClick={() => handleDelete(cat.categoryId)}
                  >
                    Xóa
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
            {editingCategory ? "Sửa Danh mục" : "Thêm danh mục"}
          </BootstrapModal.Title>
        </BootstrapModal.Header>
        <BootstrapModal.Body>
          <Form onSubmit={handleSave}>
            <Form.Group className="mb-3">
              <Form.Label>Tên danh mục</Form.Label>
              <Form.Control
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Nơi chế biến</Form.Label>
              <Form.Select
                name="targetStation"
                value={formData.targetStation}
                onChange={handleInputChange}
              >
                <option value={0}>Bếp</option>
                <option value={1}>Bar</option>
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
                {isSaving ? "Đang lưu" : "Lưu"}
              </Button>
            </div>
          </Form>
        </BootstrapModal.Body>
      </BootstrapModal>
    </Card>
  );
};

export default CategoryManager;
