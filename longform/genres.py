"""Reader questions keyed by the existing long-form genre packs.

Suggested lenses are opt-in. A custom book may freely override or mix them.
"""

PACKS = {
    "am-thuc-doi-thuong-kinh-doanh": ("slice_of_life drama", "Ai quay lại quán vì một món ăn, và lần này họ cần gì khác lần trước?"),
    "chu-thien-van-gioi-xuyen-khong": ("adventure fantasy", "Kinh nghiệm nào từng cứu nhân vật nay trở thành điểm mù khi đổi thế giới?"),
    "co-dai-dien-van-kinh-doanh": ("historical slice_of_life", "Lựa chọn mùa vụ khiến gia đình bỏ lỡ nguồn thu hay nghĩa vụ nào?"),
    "co-ngon-nao-dong-xuyen-sach": ("romance fantasy", "Sau khi nhân vật đổi một chi tiết, dự đoán nào về người mình yêu mất hiệu lực?"),
    "co-ngon-trach-dau-trong-sinh": ("historical drama", "Ai sẽ nhận ra hành vi khác thường của người sống lại và tận dụng nó ra sao?"),
    "cong-so-hon-nhan-hien-thuc": ("drama slice_of_life", "Quyết định có lợi ở cơ quan đẩy phần việc vô hình nào sang người bạn đời?"),
    "dam-my-song-nam-chu": ("romance drama", "Mỗi người có mục tiêu riêng nào mà việc đến với nhau khiến họ phải cân nhắc lại?"),
    "do-thi-cao-thu-tu-chan": ("fantasy drama", "Quyền năng nào giải được hiểm nguy nhưng khiến việc giữ đời sống bình thường khó hơn?"),
    "do-thi-cao-vo-di-nang": ("fantasy thriller", "Khi đối thủ đã biết giới hạn năng lực, nhân vật còn cách nào bảo vệ người khác?"),
    "do-thi-doi-thuong-than-hao": ("slice_of_life comedy", "Sau khi tiền giải quyết được rắc rối trước mắt, quan hệ nào trở nên khó xử?"),
    "do-thi-nao-dong-he-thong": ("fantasy comedy", "Khi tối ưu phần thưởng, nhân vật có đang phá hỏng điều mình thực sự muốn?"),
    "dong-nhan-anime-nam": ("adventure fantasy", "Quyết định mới khiến chuỗi hệ quả lệch khỏi tuyến truyện đã biết từ đâu?"),
    "game-esports-the-thao": ("drama thriller", "Đối thủ đọc được bài gì, và ai trong đội phải bỏ thói quen để đổi chiến thuật?"),
    "gia-toc-tong-mon-tu-tien": ("fantasy drama", "Trao cơ duyên hữu hạn cho một người sẽ thay đổi lòng trung thành của người còn lại thế nào?"),
    "hao-mon-nguoc-luyen-truy-the": ("romance drama", "Hành vi bù đắp nào có giá thật dù người bị tổn thương vẫn có quyền rời đi?"),
    "hien-ngon-nao-dong-hong-chuyen": ("romance comedy", "Sau biến cố gây cười, ai dám nói ra điều trước đó phải che giấu?"),
    "hinh-su-pha-an-trinh-tham": ("mystery drama", "Dấu vết nào độc giả đã thấy có hai cách hiểu, và điều gì bác bỏ một cách hiểu?"),
    "huyen-huyen-nao-dong-pha-lo-trinh": ("fantasy comedy", "Cú đảo mô-típ để lại hậu quả gì sau khi hết bất ngờ?"),
    "huyen-huyen-tien-hiep-truyen-thong": ("fantasy adventure", "Nếu không thể dựa vào cảnh giới cao hơn, nhân vật phải dùng hiểu biết nào và bỏ thứ gì?"),
    "khang-chien-diep-chien-quan-su": ("historical thriller", "Khi hai nguồn tin mâu thuẫn, quyết định tin ai gây tổn thất gì cho người vô can?"),
    "khoa-hoc-hac-cong-nghe": ("science_fiction drama", "Ai chịu tác dụng phụ đầu tiên khi phát minh ra khỏi phòng thí nghiệm?"),
    "ky-ao-phuong-tay-lanh-chua": ("fantasy adventure", "Chính sách mới của lãnh chúa chuyển gánh nặng sang cộng đồng nào và họ phản ứng ra sao?"),
    "lich-su-gia-tuong-quyen-muu": ("historical thriller", "Đồng minh nào đủ lý do đổi phe sau chiến thắng vừa rồi?"),
    "lich-su-nao-dong-thien-man": ("historical fantasy", "Hai người cùng nghe tiên báo nhưng vì địa vị khác nhau sẽ hành động trái ngược thế nào?"),
    "mat-the-quy-tac-khoa-huyen": ("horror science_fiction", "Bằng chứng nào buộc nhóm sửa giả thuyết về quy tắc trước khi quá muộn?"),
    "nam-giai-tri-showbiz": ("drama slice_of_life", "Lựa chọn nghệ thuật nào khiến nhân vật mất một cơ hội nghề nghiệp cụ thể?"),
    "nam-nien-dai-nong-thon": ("historical slice_of_life", "Cách làm ăn mới va vào lệ làng nào và ai có lý khi phản đối?"),
    "nam-trong-sinh-thanh-xuan": ("drama slice_of_life", "Người thân đã thay đổi thế nào khiến ký ức của nhân vật không còn đủ để chọn thay họ?"),
    "ngon-tinh-huyen-huyen-tien-hiep": ("romance fantasy", "Lời thề hay quy luật tu hành nào khiến hai người phải tự chọn lại quan hệ?"),
    "ngu-thu-toan-dan-chuyen-chuc": ("fantasy adventure", "Linh thú muốn gì khác chủ và lúc nào sự khác biệt ấy đổi cục diện?"),
    "nu-ao-choang-showbiz": ("drama mystery", "Khi một thân phận lộ ra, ai phải nhìn lại hành vi trước đây của mình?"),
    "nu-mat-the-thien-tai-tich-tru": ("thriller drama", "Lúc tài nguyên hữu hạn, chia sẻ hay giữ lại làm đổi niềm tin trong nhóm thế nào?"),
    "nu-nien-dai-quan-hon": ("historical romance", "Trách nhiệm với đơn vị và lựa chọn nghề nghiệp riêng buộc đôi bên thương lượng điều gì?"),
    "quan-truong-thuong-chien-cong-so": ("drama thriller", "Ai có quyền phủ quyết dù không có mặt trong phòng họp và họ cần gì?"),
    "thanh-xuan-vuon-truong-ngot-sung": ("romance slice_of_life", "Cử chỉ nhỏ nào chỉ hai người hiểu đã thay đổi sau một lần hiểu nhầm?"),
    "trinh-tham-linh-di": ("mystery horror", "Chi tiết nào vẫn đáng sợ sau khi đã có lời giải hợp lý?"),
    "truyen-dai-tong-hop": ("custom", "Nếu bỏ nhãn thể loại, điều cụ thể nào khiến độc giả muốn ở lại với nhân vật?"),
    "xuyen-nhanh-vo-han-luu": ("adventure thriller", "Luật mới của màn này vô hiệu hóa cách thắng cũ ra sao và điều gì còn theo sang màn sau?"),
}


def suggest(pack):
    lenses, question = PACKS[pack]
    return {"lenses": lenses.split(), "reader_test": question}
